export function authHeaders() {
  const token = localStorage.getItem("iw_token");
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

export async function apiFetch(path, options = {}) {
  const res = await fetch(path, { ...options, headers: authHeaders() });
  if (res.status === 401) {
    localStorage.removeItem("iw_token");
    window.location.href = "/login";
    return;
  }
  return res;
}
