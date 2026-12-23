const windows = [60, 120, 30, 60, 30, 1440];
const stamp = (r) => r.at?.toMillis?.() || 0;
const unique = (groups) => [...new Map(groups.flat().filter((r) => /^[A-Za-z0-9_-]+$/.test(r.id)).map((r) => [r.id, r])).values()].sort((a, b) => stamp(b) - stamp(a));
const requireState = (ok) => {
  if (!ok) throw Error("This record changed. Refresh and try again.");
};
export function createService(uid, { add, watch, transact }) {
  const personal = (path, second) => [watch(path, "owner", uid), watch(path, second, uid)];
  const messages = async (path) => (await watch(path + "/messages")).map((m, i) => ({ id: i + 1, body: m.body, created: stamp(m), own: m.author === uid, mine: m.author === uid }));
  const postMessage = async (path, body) => ({ id: await add(path + "/messages", { body, author: uid }) });
  async function help(id, p) {
    if (!p) {
      const rows = unique(await Promise.all([...personal("fzHelp", "helper"), watch("fzHelp", "phase", "Open")])).map((r2) => ({ ...r2, mine: r2.owner === uid, helping: r2.helper === uid }));
      const r = rows.find((x) => x.id === id);
      const notes = r && (r.mine || r.helping) && ["Accepted", "Arrived", "On loan"].includes(r.phase) ? await messages("fzHelp/" + id) : [];
      return { rows, notes };
    }
    const { action, rev, item, spot, contact, body } = p;
    if (action === "post") return { id: await add("fzHelp", { owner: uid, helper: null, item, spot, phase: "Open", rev: 0, contact: null, due: null }) };
    const path = "fzHelp/" + id;
    if (action === "message") return postMessage(path, body);
    return transact(async (t) => {
      const r = await t.read(path), mine = r.owner === uid, helper = r.helper === uid;
      const changes = {
        edit: ["Open", mine, { item, spot }],
        cancel: ["Open", mine, { phase: "Cancelled" }],
        offer: ["Open", !mine, { phase: "Offered", helper: uid, contact }],
        withdraw: ["Offered", helper, { phase: "Open", helper: null, contact: null }],
        decline: ["Offered", mine, { phase: "Open", helper: null, contact: null }],
        accept: ["Offered", mine, { phase: "Accepted" }],
        arrive: ["Accepted", helper, { phase: "Arrived" }],
        undo: ["Arrived", helper, { phase: "Accepted" }],
        receive: ["Arrived", mine, { phase: "On loan", due: Date.now() + windows[r.item] * 6e4 }],
        return: ["On loan", helper, { phase: "Returned" }]
      };
      const [from, ok, patch] = changes[action] || [];
      requireState(ok && r.phase === from && r.rev === rev);
      t.update(path, { ...patch, rev: rev + 1 });
      return { id };
    });
  }
  async function market() {
    const listings = (await watch("fzListings", "closed", false)).filter((r) => /^[A-Za-z0-9_-]+$/.test(r.id)).map((r) => ({ ...r, mine: r.owner === uid, status: r.active ? "Reserved" : "Available" }));
    const requests = unique(await Promise.all(personal("fzLoans", "borrower")));
    const loans = requests.map((r) => {
      const item = listings.find((x) => x.id === r.listing);
      const status = r.status !== "Pending" ? r.status : !item ? "Closed" : item.active ? "Unavailable" : "Pending";
      return { ...r, mine: r.owner === uid, rid: r.id, status, photo: item?.photo || "" };
    });
    return { loans, listings: listings.filter((r) => r.mine || !r.active && !loans.some((l) => l.listing === r.id)) };
  }
  return async (url, opts = {}) => {
    const u = new URL(url, "https://fazza.invalid"), path = u.pathname.slice(5), p = opts.body ? JSON.parse(opts.body) : null, id = p?.id || u.searchParams.get("id");
    if (path === "help") return Response.json(await help(id, p));
    if (path === "market") return Response.json(p ? { id: await add("fzListings", { ...p, owner: uid, closed: false, active: null }) } : await market());
    if (path === "photo") {
      const r = (await watch("fzListings", "closed", false)).find((x) => x.id === id);
      if (!r?.photo) return new Response(null, { status: 404 });
      return new Response(Uint8Array.from(atob(r.photo.split(",")[1]), (x) => x.charCodeAt(0)), { headers: { "Content-Type": "image/jpeg" } });
    }
    if (path === "chat") {
      const thread = "fzLoans/" + id;
      if (p) return Response.json(await postMessage(thread, p.body));
      const loan = (await market()).loans.find((r) => r.rid === id);
      requireState(loan);
      return Response.json({ ...loan, messages: (await messages(thread)).filter((m) => m.id > Number(u.searchParams.get("after"))) });
    }
    const result = await transact(async (t) => {
      const loan = path === "decision" ? await t.read("fzLoans/" + id) : null;
      const key = "fzListings/" + (loan ? loan.listing : id), item = await t.read(key);
      requireState(!item.closed);
      if (path === "close") {
        requireState(item.owner === uid && !item.active);
        t.update(key, { closed: true });
      } else if (path === "request") {
        requireState(item.owner !== uid && !item.active);
        const { title, place, duration, owner } = item;
        return { id: t.create("fzLoans", { listing: id, title, place, duration, owner, borrower: uid, status: "Pending" }) };
      } else {
        requireState(loan && loan.owner === uid);
        if (p.status === "Returned") {
          requireState(loan.status === "Accepted" && item.active === id);
          t.update(key, { active: null });
        } else {
          requireState(loan.status === "Pending" && !item.active && ["Accepted", "Declined"].includes(p.status));
          if (p.status === "Accepted") t.update(key, { active: id });
        }
        t.update("fzLoans/" + id, { status: p.status });
      }
      return { id };
    });
    return Response.json(result);
  };
}
