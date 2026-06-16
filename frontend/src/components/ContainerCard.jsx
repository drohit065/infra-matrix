import { useState } from "react";
import { Play, Square, RotateCcw, ScrollText, Container } from "lucide-react";
import { apiFetch } from "../hooks/useApi.js";

const STATUS_STYLES = {
  running: "bg-green-500/15 text-green-400 border-green-500/30",
  exited: "bg-red-500/15 text-red-400 border-red-500/30",
  paused: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  created: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  restarting: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  dead: "bg-gray-500/15 text-gray-400 border-gray-500/30",
};

export default function ContainerCard({ container, onRefresh, onViewLogs }) {
  const [loading, setLoading] = useState(null);

  const doAction = async (action) => {
    setLoading(action);
    try {
      await apiFetch(`/api/containers/${container.id}/${action}`, { method: "POST" });
      await onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(null);
    }
  };

  const statusStyle = STATUS_STYLES[container.status] || STATUS_STYLES.dead;
  const isRunning = container.status === "running";

  const portList = Object.entries(container.ports || {})
    .flatMap(([proto, hosts]) => hosts.map((h) => `${h}→${proto}`))
    .join(", ");

  return (
    <div className="bg-surface-800 border border-surface-600 rounded-xl p-4 hover:border-surface-500 transition-colors">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Container size={16} className="text-blue-400 shrink-0" />
          <span className="font-medium text-white text-sm truncate" title={container.name}>
            {container.name}
          </span>
        </div>
        <span
          className={`shrink-0 text-xs px-2 py-0.5 rounded-full border font-medium ${statusStyle}`}
        >
          {container.status}
        </span>
      </div>

      <div className="space-y-1 text-xs text-gray-400 mb-4">
        <div className="truncate" title={container.image}>
          <span className="text-gray-500">image </span>
          <span className="text-gray-300">{container.image}</span>
        </div>
        {container.uptime && (
          <div>
            <span className="text-gray-500">uptime </span>
            <span className="text-green-400">{container.uptime}</span>
          </div>
        )}
        {portList && (
          <div className="truncate" title={portList}>
            <span className="text-gray-500">ports </span>
            <span className="text-blue-300">{portList}</span>
          </div>
        )}
        {!portList && (
          <div>
            <span className="text-gray-500">ports </span>
            <span className="text-gray-600">none</span>
          </div>
        )}
      </div>

      <div className="flex gap-1.5 flex-wrap">
        {!isRunning && (
          <ActionButton
            icon={<Play size={12} />}
            label="Start"
            loading={loading === "start"}
            onClick={() => doAction("start")}
            color="green"
          />
        )}
        {isRunning && (
          <ActionButton
            icon={<Square size={12} />}
            label="Stop"
            loading={loading === "stop"}
            onClick={() => doAction("stop")}
            color="red"
          />
        )}
        {isRunning && (
          <ActionButton
            icon={<RotateCcw size={12} />}
            label="Restart"
            loading={loading === "restart"}
            onClick={() => doAction("restart")}
            color="yellow"
          />
        )}
        <ActionButton
          icon={<ScrollText size={12} />}
          label="Logs"
          onClick={onViewLogs}
          color="blue"
        />
      </div>
    </div>
  );
}

function ActionButton({ icon, label, onClick, loading, color }) {
  const colors = {
    green: "bg-green-500/10 hover:bg-green-500/20 text-green-400 border-green-500/30",
    red: "bg-red-500/10 hover:bg-red-500/20 text-red-400 border-red-500/30",
    yellow: "bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    blue: "bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border-blue-500/30",
  };
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg border transition-colors disabled:opacity-50 ${colors[color]}`}
    >
      {loading ? (
        <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        icon
      )}
      {label}
    </button>
  );
}
