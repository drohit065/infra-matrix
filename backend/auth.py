import os
import jwt
import time

SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production-please")
DASHBOARD_PASSWORD = os.getenv("DASHBOARD_PASSWORD", "admin")


def verify_password(password: str) -> bool:
    return password == DASHBOARD_PASSWORD


def create_token() -> str:
    payload = {"sub": "user", "exp": time.time() + 86400}
    return jwt.encode(payload, SECRET_KEY, algorithm="HS256")


def verify_token(token: str) -> bool:
    if not token:
        return False
    try:
        jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        return True
    except Exception:
        return False
