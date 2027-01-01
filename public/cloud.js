let backend;
export function sessionFetch(url, options = {}) {
  if (backend) return backend.request(url, options);
  let session = JSON.parse(localStorage.getItem("fazza-live-session") || "null");
  if (!session || session.until <= Date.now()) {
    session = { token: crypto.randomUUID(), until: Date.now() + 6048e5 };
    localStorage.setItem("fazza-live-session", JSON.stringify(session));
  }
  return fetch(url, { ...options, headers: { ...options.headers, "X-Fazza-Session": session.token } });
}
async function api(action, data) {
  const response = await sessionFetch(
    "/api/" + action,
    data ? {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    } : { cache: "no-store" }
  );
  if (!response.ok) throw Error("Storage unavailable");
  return response.json();
}
export async function connect(config) {
  if (config.database === "Firebase") {
    const { start } = await import("./firestore.js?v=28");
    backend = await start(config);
    return backend;
  }
  let pending = Promise.resolve();
  const queue = (action, data) => {
    pending = pending.catch(() => {
    }).then(() => api(action, data));
    return pending;
  };
  return {
    load: () => api("profile"),
    save: (p) => queue("profile", p),
    record: (e) => queue("event", e),
    list: () => queue("events")
  };
}
