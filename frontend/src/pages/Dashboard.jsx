import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Container,
  Cpu,
  RefreshCw,
  LogOut,
  LayoutDashboard,
  Search,
} from "lucide-react";
import ContainerCard from "../components/ContainerCard.jsx";
import ServiceCard from "../components/ServiceCard.jsx";
import LogViewer from "../components/LogViewer.jsx";
import { apiFetch } from "../hooks/useApi.js";

const TABS = ["containers", "services"];

export default function Dashboard() {
  const [tab, setTab] = useState("containers");
  const [containers, setContainers] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [logTarget, setLogTarget] = useState(null);
  const navigate = useNavigate();

  const fetchContainers = useCallback(async () => {
    const res = await apiFetch("/api/containers");
    if (res) setContainers(await res.json());
  }, []);

  const fetchServices = useCallback(async () => {
    const res = await apiFetch("/api/services");
    if (res) setServices(await res.json());
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchContainers(), fetchServices()]);
    setLoading(false);
  }, [fetchContainers, fetchServices]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    if (tab === "containers") await fetchContainers();
    else await fetchServices();
    setRefreshing(false);
  }, [tab, fetchContainers, fetchServices]);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(() => {
      if (tab === "containers") fetchContainers();
      else fetchServices();
    }, 10000);
    return () => clearInterval(interval);
  }, [tab, fetchAll, fetchContainers, fetchServices]);

  const logout = () => {
    localStorage.removeItem("iw_token");
    navigate("/login");
  };

  const filteredContainers = containers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.image.toLowerCase().includes(search.toLowerCase())
  );

  const filteredServices = services.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    running: containers.filter((c) => c.status === "running").length,
    total: containers.length,
    activeServices: services.filter((s) => s.active === "active").length,
    failedServices: services.filter((s) => s.active === "failed").length,
  };

  const getWsHost = () => {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    return `${proto}://${window.location.host}`;
  };

  return (
    <div className="min-h-screen bg-surface-900 flex flex-col">
      <header className="border-b border-surface-600 bg-surface-800 px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <LayoutDashboard size={20} className="text-blue-400" />
          <span className="font-bold text-white text-lg">InfraWatch</span>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors px-2 py-1.5 rounded-lg hover:bg-surface-700"
        >
          <LogOut size={14} />
          Sign out
        </button>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-6 pt-5">
        <StatCard label="Running" value={stats.running} color="green" />
        <StatCard label="Total Containers" value={stats.total} color="blue" />
        <StatCard label="Active Services" value={stats.activeServices} color="purple" />
        <StatCard
          label="Failed Services"
          value={stats.failedServices}
          color={stats.failedServices > 0 ? "red" : "gray"}
        />
      </div>

      <div className="flex items-center justify-between px-6 pt-5 pb-3 gap-4">
        <div className="flex gap-1 bg-surface-800 border border-surface-600 rounded-xl p-1">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => {
                setTab(t);
                setSearch("");
              }}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
                tab === t
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-surface-700"
              }`}
            >
              {t === "containers" ? <Container size={14} /> : <Cpu size={14} />}
              {t}
              {t === "containers" && (
                <span className="ml-1 text-xs bg-surface-600 px-1.5 py-0.5 rounded-full">
                  {containers.length}
                </span>
              )}
              {t === "services" && (
                <span className="ml-1 text-xs bg-surface-600 px-1.5 py-0.5 rounded-full">
                  {services.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-xs">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Filter ${tab}...`}
              className="w-full bg-surface-800 border border-surface-600 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="p-2 bg-surface-800 border border-surface-600 rounded-lg text-gray-400 hover:text-white hover:border-surface-500 transition-colors disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <main className="flex-1 px-6 pb-6">
        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {tab === "containers" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredContainers.length === 0 ? (
                  <div className="col-span-full text-center text-gray-500 py-12 text-sm">
                    {search ? "No containers match your filter." : "No containers found."}
                  </div>
                ) : (
                  filteredContainers.map((c) => (
                    <ContainerCard
                      key={c.id}
                      container={c}
                      onRefresh={fetchContainers}
                      onViewLogs={() =>
                        setLogTarget({
                          title: c.name,
                          url: `${getWsHost()}/ws/logs/${c.id}`,
                        })
                      }
                    />
                  ))
                )}
              </div>
            )}

            {tab === "services" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredServices.length === 0 ? (
                  <div className="col-span-full text-center text-gray-500 py-12 text-sm">
                    {search
                      ? "No services match your filter."
                      : "No systemd services found. Make sure the container has D-Bus access."}
                  </div>
                ) : (
                  filteredServices.map((s) => (
                    <ServiceCard
                      key={s.name}
                      service={s}
                      onRefresh={fetchServices}
                      onViewLogs={() =>
                        setLogTarget({
                          title: s.name,
                          url: `${getWsHost()}/ws/service-logs/${encodeURIComponent(s.name)}`,
                        })
                      }
                    />
                  ))
                )}
              </div>
            )}
          </>
        )}
      </main>

      {logTarget && (
        <LogViewer
          title={logTarget.title}
          wsUrl={logTarget.url}
          onClose={() => setLogTarget(null)}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, color }) {
  const colors = {
    green: "text-green-400",
    blue: "text-blue-400",
    purple: "text-purple-400",
    red: "text-red-400",
    gray: "text-gray-400",
  };
  return (
    <div className="bg-surface-800 border border-surface-600 rounded-xl px-4 py-3">
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <p className={`text-2xl font-bold ${colors[color]}`}>{value}</p>
    </div>
  );
}
