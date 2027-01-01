const windows = [60, 120, 30, 60, 30, 1440, 60, 60];
const stamp = (r) => r.at?.toMillis?.() || 0;
const unique = (groups) => {
  const rows = new Map();
  for (const r of groups.flat()) {
    if (!/^[A-Za-z0-9_-]+$/.test(r.id)) continue;
    const previous = rows.get(r.id);
    if (!previous || (r.rev ?? 0) >= (previous.rev ?? 0)) rows.set(r.id, r);
  }
  return [...rows.values()].sort((a, b) => stamp(b) - stamp(a));
};
const requireState = (ok) => {
  if (!ok) throw Error("This record changed. Refresh and try again.");
};
export function createService(uid, { add, watch, transact }) {
  const personal = (path, second) => [watch(path, "owner", uid), watch(path, second, uid)];
  const messages = async (path) => (await watch(path + "/messages")).map((m, i) => ({ id: i + 1, body: m.body, created: stamp(m), own: m.author === uid, mine: m.author === uid }));
  const postMessage = async (path, body) => ({ id: await add(path + "/messages", { body, author: uid }) });
  async function help(id, p, includeNotes = true) {
    if (!p) {
      const rows = unique(await Promise.all([...personal("fzHelp", "helper"), watch("fzHelp", "phase", "Open")])).map((r2) => ({ ...r2, mine: r2.owner === uid, helping: r2.helper === uid }));
      const r = rows.find((x) => x.id === id);
      let notes = [], notesError = false;
      if (includeNotes && r && (r.mine || r.helping) && ["Accepted", "Arrived", "Handoff", "On loan"].includes(r.phase)) {
        try { notes = await messages("fzHelp/" + id); }
        catch (error) { notesError = true; }
      }
      return { rows, notes, notesError };
    }
    const { action, rev, item, spot, contact, body, durationMinutes, chargerType } = p;
    if (["post","edit"].includes(action)) {
      requireState(Number.isInteger(item) && item>=0 && item<windows.length && [0,1,2].includes(spot) && (durationMinutes===undefined || [30,60,120].includes(durationMinutes)) && (chargerType===undefined || item===0 && ["USB-C","Lightning"].includes(chargerType)));
    }
    if (action === "post") {
      requireState(Number.isInteger(item) && item>=0 && item<windows.length && [0,1,2].includes(spot) && (durationMinutes===undefined || [30,60,120].includes(durationMinutes)));
      return { id: await add("fzHelp", { owner: uid, helper: null, item, spot, phase: "Open", rev: 0, contact: null, due: null, ...(durationMinutes===undefined ? {} : {durationMinutes}), ...(chargerType===undefined ? {} : {chargerType}) }) };
    }
    const path = "fzHelp/" + id;
    if (action === "message") { requireState(typeof body==="string" && body.trim().length>0 && body.length<=500); return postMessage(path, body.trim()); }
    return transact(async (t) => {
      const r = await t.read(path), mine = r.owner === uid, helper = r.helper === uid;
      const changes = {
        edit: ["Open", mine, { item, spot, ...(durationMinutes===undefined?{}:{durationMinutes}), ...(chargerType===undefined?{}:{chargerType}) }],
        cancel: [r.phase, mine && ["Open","Offered","Accepted","Arrived","Handoff"].includes(r.phase), { phase: "Cancelled" }],
        offer: ["Open", !mine, { phase: "Offered", helper: uid, contact }],
        withdraw: ["Offered", helper, { phase: "Open", helper: null, contact: null }],
        decline: ["Offered", mine, { phase: "Open", helper: null, contact: null }],
        accept: ["Offered", mine, { phase: "Accepted" }],
        arrive: ["Accepted", helper, { phase: "Arrived" }],
        undo: ["Arrived", helper, { phase: "Accepted" }],
        handoff: ["Arrived", helper, {phase:"Handoff"}],
        receive: [r.phase, mine && ["Arrived","Handoff"].includes(r.phase), { phase: "On loan", due: Date.now() + (r.durationMinutes || windows[r.item]) * 6e4 }],
        return: ["On loan", helper, { phase: "Returned" }]
      };
      const [from, ok, patch] = changes[action] || [];
      // A retry of an already committed decision is safe only for the owner,
      // on the immediately following revision and the exact resulting state.
      if (mine && Number.isInteger(rev) && r.rev === rev + 1 &&
          ((action === "accept" && r.phase === "Accepted") ||
           (action === "decline" && r.phase === "Open" && r.helper === null && r.contact === null))) {
        return { id, phase: r.phase, rev: r.rev };
      }
      requireState(ok && r.phase === from && r.rev === rev);
      t.update(path, { ...patch, rev: rev + 1 });
      return { id, phase: patch.phase || r.phase, rev: rev + 1 };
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
    if (path === "help") return Response.json(await help(id, p, u.searchParams.get("notes") !== "0"));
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
