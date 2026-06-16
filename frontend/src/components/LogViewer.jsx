import { useEffect, useRef, useState, useCallback } from "react";
import { X, Terminal, Trash2, PauseCircle, PlayCircle } from "lucide-react";

export default function LogViewer({ title, wsUrl, onClose }) {
  const [lines, setLines] = useState([]);
  const [paused, setPaused] = useState(false);
  const [connected, setConnected] = useState(false);
  const bottomRef = useRef(null);
  const wsRef = useRef(null);
  const pausedRef = useRef(false);
  const bufferRef = useRef([]);

  pausedRef.current = paused;

  const flush = useCallback(() => {
    if (bufferRef.current.length > 0) {
      setLines((prev) => {
        const next = [...prev, ...bufferRef.current].slice(-2000);
        bufferRef.current = [];
        return next;
      });
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("iw_token");
    const url = `${wsUrl}?token=${token}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);
    ws.onmessage = (e) => {
      if (!pausedRef.current) {
        bufferRef.current.push(e.data);
      }
    };

    const interval = setInterval(flush, 150);
    return () => {
      clearInterval(interval);
      ws.close();
    };
  }, [wsUrl, flush]);

  useEffect(() => {
    if (!paused && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [lines, paused]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-5xl h-[80vh] flex flex-col bg-surface-800 border border-surface-600 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-surface-600 shrink-0">
          <div className="flex items-center gap-2">
            <Terminal size={16} className="text-green-400" />
            <span className="text-sm font-medium text-white">{title}</span>
            <span
              className={`ml-2 w-2 h-2 rounded-full ${connected ? "bg-green-400" : "bg-red-400"}`}
            />
            <span className="text-xs text-gray-400">{connected ? "connected" : "disconnected"}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPaused((p) => !p)}
              className="p-1.5 rounded-lg hover:bg-surface-700 text-gray-400 hover:text-white transition-colors"
              title={paused ? "Resume" : "Pause"}
            >
              {paused ? <PlayCircle size={16} /> : <PauseCircle size={16} />}
            </button>
            <button
              onClick={() => setLines([])}
              className="p-1.5 rounded-lg hover:bg-surface-700 text-gray-400 hover:text-white transition-colors"
              title="Clear logs"
            >
              <Trash2 size={16} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-surface-700 text-gray-400 hover:text-white transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#010409] p-4">
          {lines.length === 0 && (
            <p className="text-xs text-gray-500 italic">Waiting for logs...</p>
          )}
          {lines.map((line, i) => (
            <div key={i} className="log-line text-green-300">
              {line}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {paused && (
          <div className="px-4 py-1.5 bg-yellow-500/10 border-t border-yellow-500/20 shrink-0">
            <p className="text-xs text-yellow-400">Paused — new logs are buffered</p>
          </div>
        )}
      </div>
    </div>
  );
}
