let backend, session;
export function sessionFetch(url, options = {}) {
  if (backend) return backend.request(url, options);
  if (!session) return Promise.reject(Error("Sign in first."));
  return fetch(url, { ...options, headers: { ...options.headers, "X-Fazza-Session": session } });
}
async function api(action, data) {
  const response = await sessionFetch("/api/" + action, data ? {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)} : {cache:"no-store"});
  if (!response.ok) throw Error("Storage unavailable");
  return response.json();
}
export async function connect(config, credentials) {
  if (config.database === "Firebase") {
    const { start } = await import("./firestore.js");
    backend = await start(config, credentials);
    return backend;
  }
  const r=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(credentials)});
  if(!r.ok)throw Error("Sign-in failed. Check email/password or create a new local test account.");
  session=(await r.json()).token;
  let pending=Promise.resolve();
  const queue=(action,data)=>(pending=pending.catch(()=>{}).then(()=>api(action,data)));
  return {load:()=>api("profile"),save:p=>queue("profile",p),record:e=>queue("event",e),list:()=>queue("events"),signOut:async()=>{await api("logout",{});session=null;}};
}
