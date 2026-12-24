const windows = [60, 120, 30, 60, 30, 1440];
const stamp = (r) => r.at?.toMillis?.() || 0;
const unique = (groups) => [...new Map(groups.flat().filter((r) => /^[A-Za-z0-9_-]+$/.test(r.id)).map((r) => [r.id, r])).values()].sort((a, b) => stamp(b) - stamp(a));
const requireState = (ok) => {
  if (!ok) throw Error("This record changed. Refresh and try again.");
};
export function createService(uid, { add, watch, transact, readContact, writeContact }) {
  const personal = (path, second) => [watch(path, "owner", uid), watch(path, second, uid)];
  async function help(id, p) {
    if (!p) {
      const rows = unique(await Promise.all([...personal("fzHelp", "helper"), watch("fzHelp", "phase", "Open")])).map((r2) => ({ ...r2, mine: r2.owner === uid, helping: r2.helper === uid }));
      return { rows };
    }
    const { action, rev, item, spot, contact, body } = p;
    if (action === "post") return { id: await add("fzHelp", { owner: uid, helper: null, item, spot, phase: "Open", rev: 0, contact: null, due: null }) };
    const path = "fzHelp/" + id;
    if (action === "message") throw Error("Messages disabled");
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
    if (path === "contact") {
      const group = p?.group || u.searchParams.get("group");
      requireState(["help","loan"].includes(group) && /^[A-Za-z0-9_-]+$/.test(id || ""));
      const kind = group === "help" ? "fzHelp" : "fzLoans";
      const r = await transact(t=>t.read(kind+"/"+id));
      const other = r.owner===uid ? (group==="help"?r.helper:r.borrower) : r.owner;
      const member = r.owner===uid || (group==="help"?r.helper:r.borrower)===uid;
      const active = group==="help"?["Accepted","Arrived"].includes(r.phase):r.status==="Accepted"&&!r.received;
      requireState(member && other && active);
      const base=kind+"/"+id+"/contacts/";
      if(p) {
        requireState(typeof p.phone==="string" && (p.phone==="" || /^\+?[0-9]{8,15}$/.test(p.phone)));
        await writeContact(base+uid,p.phone);
        return Response.json({ok:true});
      }
      const own=(await readContact(base+uid))?.phone||"";
      let otherPhone="";
      if(own) { try { otherPhone=(await readContact(base+other))?.phone||""; } catch {} }
      return Response.json({own:!!own,otherPhone});
    }
    if (path === "help") return Response.json(await help(id, p));
    if (path === "market") return Response.json(p ? { id: await add("fzListings", { ...p, owner: uid, closed: false, active: null }) } : await market());
    if (path === "photo") {
      const r = (await watch("fzListings", "closed", false)).find((x) => x.id === id);
      if (!r?.photo) return new Response(null, { status: 404 });
      return new Response(Uint8Array.from(atob(r.photo.split(",")[1]), (x) => x.charCodeAt(0)), { headers: { "Content-Type": "image/jpeg" } });
    }
    if (path === "chat") throw Error("Messages disabled");
    if (path === "handoff") {
      return Response.json(await transact(async t=>{
        const key="fzLoans/"+id, r=await t.read(key);
        requireState(r.status==="Accepted");
        if(p.action==="arrive"){requireState(r.owner===uid&&!r.arrived&&!r.received);t.update(key,{arrived:true});}
        else if(p.action==="receive"){requireState(r.borrower===uid&&r.arrived&&!r.received);t.update(key,{received:true});}
        else throw Error("Unknown action");
        return {id};
      }));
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
