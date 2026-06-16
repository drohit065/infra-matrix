import asyncio
import json
import os
import subprocess
from datetime import datetime, timezone

import docker
from auth import create_token, verify_password, verify_token
from fastapi import Depends, FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

app = FastAPI(title="InfraWatch API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not verify_token(credentials.credentials):
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return True


def get_docker_client():
    try:
        return docker.from_env()
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Docker unavailable: {e}")


class LoginRequest(BaseModel):
    password: str


@app.post("/api/auth/login")
def login(data: LoginRequest):
    if not verify_password(data.password):
        raise HTTPException(status_code=401, detail="Invalid password")
    return {"token": create_token()}


@app.get("/api/containers")
def list_containers(auth=Depends(get_current_user)):
    client = get_docker_client()
    containers = client.containers.list(all=True)
    result = []
    for c in containers:
        c.reload()
        ports = {}
        if c.ports:
            for proto_port, bindings in c.ports.items():
                if bindings:
                    ports[proto_port] = [b["HostPort"] for b in bindings]

        uptime = None
        state = c.attrs.get("State", {})
        started_at = state.get("StartedAt", "")
        if c.status == "running" and started_at:
            try:
                start = datetime.fromisoformat(started_at.replace("Z", "+00:00"))
                diff = datetime.now(timezone.utc) - start
                total = int(diff.total_seconds())
                h, remainder = divmod(total, 3600)
                m, s = divmod(remainder, 60)
                uptime = f"{h}h {m}m {s}s" if h else f"{m}m {s}s"
            except Exception:
                pass

        result.append(
            {
                "id": c.short_id,
                "full_id": c.id,
                "name": c.name,
                "image": c.image.tags[0] if c.image.tags else c.image.short_id,
                "status": c.status,
                "uptime": uptime,
                "ports": ports,
            }
        )
    return result


@app.post("/api/containers/{container_id}/{action}")
def container_action(container_id: str, action: str, auth=Depends(get_current_user)):
    if action not in ("start", "stop", "restart"):
        raise HTTPException(status_code=400, detail="Invalid action")
    client = get_docker_client()
    try:
        c = client.containers.get(container_id)
        getattr(c, action)()
        return {"status": "ok", "action": action, "container": container_id}
    except docker.errors.NotFound:
        raise HTTPException(status_code=404, detail="Container not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.websocket("/ws/logs/{container_id}")
async def container_logs_ws(websocket: WebSocket, container_id: str, token: str = ""):
    if not verify_token(token):
        await websocket.close(code=4001)
        return

    await websocket.accept()
    client = docker.from_env()
    try:
        container = client.containers.get(container_id)

        def stream_logs():
            for line in container.logs(stream=True, follow=True, tail=200):
                yield line.decode("utf-8", errors="replace").rstrip()

        for line in stream_logs():
            try:
                await websocket.send_text(line)
            except WebSocketDisconnect:
                break
            await asyncio.sleep(0)
    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_text(f"[error] {e}")
        except Exception:
            pass
    finally:
        try:
            await websocket.close()
        except Exception:
            pass


@app.get("/api/services")
def list_services(auth=Depends(get_current_user)):
    result = subprocess.run(
        [
            "systemctl",
            "list-units",
            "--type=service",
            "--all",
            "--no-pager",
            "--output=json",
        ],
        capture_output=True,
        text=True,
        timeout=10,
    )
    if result.returncode != 0 or not result.stdout.strip():
        return []
    try:
        units = json.loads(result.stdout)
        return [
            {
                "name": u.get("unit", ""),
                "load": u.get("load", ""),
                "active": u.get("active", ""),
                "sub": u.get("sub", ""),
                "description": u.get("description", ""),
            }
            for u in units
        ]
    except Exception:
        return []


@app.post("/api/services/{service_name}/{action}")
def service_action(service_name: str, action: str, auth=Depends(get_current_user)):
    if action not in ("start", "stop", "restart", "enable", "disable"):
        raise HTTPException(status_code=400, detail="Invalid action")
    result = subprocess.run(
        ["systemctl", action, service_name],
        capture_output=True,
        text=True,
        timeout=30,
    )
    if result.returncode != 0:
        raise HTTPException(status_code=500, detail=result.stderr or result.stdout)
    return {"status": "ok", "action": action, "service": service_name}


@app.websocket("/ws/service-logs/{service_name}")
async def service_logs_ws(websocket: WebSocket, service_name: str, token: str = ""):
    if not verify_token(token):
        await websocket.close(code=4001)
        return

    await websocket.accept()
    process = None
    try:
        process = await asyncio.create_subprocess_exec(
            "journalctl",
            "-u",
            service_name,
            "-f",
            "-n",
            "200",
            "--no-pager",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.STDOUT,
        )
        while True:
            line = await process.stdout.readline()
            if not line:
                break
            try:
                await websocket.send_text(line.decode("utf-8", errors="replace").rstrip())
            except WebSocketDisconnect:
                break
    except WebSocketDisconnect:
        pass
    except Exception as e:
        try:
            await websocket.send_text(f"[error] {e}")
        except Exception:
            pass
    finally:
        if process:
            try:
                process.terminate()
            except Exception:
                pass
        try:
            await websocket.close()
        except Exception:
            pass
