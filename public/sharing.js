import {mountContact} from "./contact.js";
import {sessionFetch} from "./cloud.js";
let current, selected, thread;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
async function call(path, data) {
  const r = await sessionFetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  const v = await r.json().catch(() => null);
  if (!r.ok || !v)
    throw Error(v?.message || "Could not connect. Reload and try again.");
  return v;
}
async function photo(file) {
  if (!file?.size) return "";
  if (!file.type.startsWith("image/") || file.size > 10000000)
    throw Error("Choose an image under 10 MB.");
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 640 / Math.max(img.width, img.height));
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  for (const q of [0.8, 0.6, 0.4, 0.2]) {
    const src = canvas.toDataURL("image/jpeg", q);
    if (src.length <= 180000) return src;
  }
  throw Error("Choose a smaller image.");
}
export function stopSharing() {
  if (current) {
    clearTimeout(current.timer);
    current.active = false;
  }
}
export function mount({
  page,
  draw,
  announce,
  log,
  contrast,
  cloud,
  box,
  button,
  primary,
  root,
}) {
  const ctx = (current = { active: true }),
    $ = (s) => root.querySelector(s);
  const go = (name, id) => {
    if (name === "loanDetail") thread = id;
    draw(name);
  };
  function fail(e) {
    if (ctx.active) announce(e.message || "Try again.");
  }
  if (!cloud) {
    root.textContent =
      "Live exchange requires a connection. Reload to reconnect.";
    return;
  }
  const action = (label, a, c = "") =>
    '<button type="button" class="' +
    c +
    '" data-do="' +
    a +
    '">' +
    label +
    "</button>";
  function photos(){
    for(const img of root.querySelectorAll("img[data-photo]")){
      sessionFetch("/api/photo?id="+encodeURIComponent(img.dataset.photo))
        .then(r=>r.ok?r.blob():Promise.reject()).then(blob=>{
          if(!img.isConnected)return;
          img.onload=img.onerror=()=>URL.revokeObjectURL(img.src);
          img.src=URL.createObjectURL(blob);
        }).catch(()=>{img.alt="Photo unavailable"});
    }
  }
  const picture = (o) =>
    o.photo
      ? '<img alt="" data-photo="' + o.id + '">'
      : '<span class="tile" aria-hidden="true">' +
        esc(o.title.slice(0, 1)) +
        "</span>";
  const item = (o) =>
    '<b dir="auto">' +
    esc(o.title) +
    "</b><br>" +
    esc(o.place) +
    " · " +
    esc(o.duration);
  function card(o, a, tip) {
    return action(
      picture(o) +
        "<span>" +
        item(o) +
        '<small dir="auto">' +
        esc(tip) +
        "</small></span>",
      a,
      "row",
    );
  }
  async function run(btn, work) {
    btn.disabled = true;
    try {
      await work();
    } catch (e) {
      fail(e);
      if (page === "lend" && ctx.active) $("#validation").textContent = "Could not publish. Check your connection and try again; your entries are preserved.";
    } finally {
      btn.disabled = false;
    }
  }
  let busy = false,
    cache = "",
    offers = [],
    last = 0,
    version = 0;
  async function refresh() {
    if (!ctx.active || busy || document.hidden) return;
    busy = true;
    try {
      if (page === "loanDetail") {
        const d=(await call("market")).loans.find(x=>x.rid===thread);
        if(!ctx.active)return;
        if(!d){$("#meta").textContent="Request unavailable.";return;}
        if(ctx.lastReceived===false&&d.received&&d.mine){draw("celebration");return;}
        ctx.lastReceived=!!d.received;
        $("#meta").innerHTML=item(d)+"<br><strong>"+esc(d.status)+"</strong>";
        const controls=d.mine && d.status==="Pending"?'<div class="duo">'+action("Accept","Accepted","primary")+action("Decline","Declined")+"</div>":d.status==="Accepted"?(d.received?button("View celebration","celebration")+(d.mine?action("Confirm return","Returned"):""):d.mine&&!d.arrived?action("I arrived","arrive","primary"):!d.mine&&d.arrived?action("Confirm item received","receive","primary"):""):"";
        if(cache!==controls){$("#choices").innerHTML=controls;cache=controls;}
        const target=$("#private-contact");
        if(d.status==="Accepted"&&!d.received){target.hidden=false;mountContact(target,"loan",thread);}
        else{target.hidden=true;target.innerHTML="";delete target.dataset.ready;}
        $("#status").textContent=d.received?"Item handoff confirmed.":d.arrived?"The lender has arrived.":d.status==="Accepted"?"Meet at the campus pickup point shown above.":"Contact options become available after acceptance.";
      } else {
        const d = await call("market");
        if (!ctx.active) return;
        offers = d.listings;
        const loanCards = (list) =>
          list
            .map((o) =>
              card(
                o,
                "loan:" + o.rid,
                (o.mine ? "Lending" : "Borrowing") +
                  " · " +
                  o.status +
                  " · " +
                  "View request",
              ),
            )
            .join("");
        let out = "";
        if (page === "borrow")
          out =
            "<h2>Campus offers</h2>" +
            (offers
              .filter((o) => !o.mine)
              .map((o) => card(o, "review:" + o.id, "Review & request"))
              .join("") || box("No new offers yet. Offers published by another student will appear here.")) +
            button("My requests", "track");
        if (page === "mine")
          out =
            "<h2>Incoming requests</h2>" +
            (loanCards(d.loans.filter((o) => o.mine)) ||
              box("Requests will appear here.")) +
            "<h2>Your listings</h2>" +
            offers
              .filter((o) => o.mine)
              .map(
                (o) =>
                  '<article class="panel">' +
                  (o.photo ? picture(o) : "") +
                  "<div>" +
                  item(o) +
                  '</div><p dir="auto">' +
                  esc(o.details) +
                  "</p><strong>" +
                  o.status +
                  "</strong>" +
                  (o.status === "Available"
                    ? action("Withdraw offer", "close:" + o.id)
                    : "") +
                  "</article>",
              )
              .join("") +
            primary("Offer another item", "lend");
        if (page === "track")
          out =
            (page === "track" ? "<h2>Campus requests</h2>" : "") +
            (loanCards(d.loans.filter((o) => !o.mine)) ||
              box(
                "No requests yet. Browse campus offers.",
              )) +
            button("Borrow an item", "borrow");
        if (cache !== out || !root.children.length) {
          root.innerHTML = out; photos();
          cache = out;
        }
      }
    } catch (e) {
      if (ctx.active) {
        if (!cache && page !== "loanDetail") root.textContent = "Could not load live data. Retrying…";
        else if (page === "loanDetail") $("#status").textContent = "Reconnecting…";
      }
    } finally {
      busy = false;
    }
  }
  function loop() {
    if (!ctx.active) return;
    refresh();
    ctx.timer = setTimeout(loop, page === "loanDetail" ? 2000 : 5000);
  }
  root.onclick = (e) => {
    const btn = e.target.closest("[data-do]");
    if (!btn) return;
    const [a, key] = btn.dataset.do.split(":");
    if (a === "review") {
      selected = offers.find((o) => o.id === key);
      return draw("listing");
    }
    if (a === "loan") return go("loanDetail", key);
    run(btn, async () => {
      if (a === "request") {
        const r = await call("request", { id: selected.id });
        if (ctx.active) go("loanDetail", r.id);
      } else if (a === "arrive" || a === "receive") {
        await call("handoff",{id:thread,action:a});
        if(ctx.active){if(a==="receive")draw("celebration");else refresh();}
      } else if (a === "close") {
        if (confirm("Withdraw this offer and close pending requests?")) {
          await call("close", { id: key });
          refresh();
        }
      } else {
        if (
          (a === "Returned" || a === "Declined") &&
          !confirm(
            a === "Returned"
              ? "Have you received your item back?"
              : "Decline this request?",
          )
        )
          return;
        await call("decision", { id: thread, status: a });
        version++;
        refresh();
      }
    });
  };
  if (page === "listing") {
    root.innerHTML =
      (selected.photo ? picture(selected) : "") +
      box(
        "<div>" +
          item(selected) +
          '</div><p dir="auto">' +
          esc(selected.details) +
          "</p>",
      ) +
      "<p>The lender can accept your request. You can then choose contact options.</p>" +
      action("Send request", "request", "primary") +
      button("Choose another item", "borrow");
    photos(); return;
  }
  if (page === "loanDetail") {
    root.innerHTML='<div id="meta" class="panel">Opening request…</div><div id="choices"></div><small id="status" role="status"></small><div id="private-contact" hidden></div>'+button("Back to Home","home");
    loop(); return;
  }
  if (page !== "lend") {
    root.textContent = "Loading…";
    loop();
    return;
  }
  root.innerHTML =
    '<p>Share an item with students who can access Fazza.</p><p class="required-note">Fields marked <strong>*</strong> are required.</p><form novalidate><label>Item <span class="required-mark" aria-hidden="true">*</span><select name="type" required><option value="">Select an item</option><option>Charger</option><option>Calculator</option><option>Umbrella</option><option>Textbook</option><option>Pen</option><option>Other</option></select></label><label hidden>Item name <span class="required-mark" aria-hidden="true">*</span><input name="custom" maxlength="48" dir="auto"></label><label>Description <span class="required-mark" aria-hidden="true">*</span><textarea name="details" maxlength="220" dir="auto" required placeholder="Condition, model or useful details"></textarea></label><label>Building & pickup point <span class="required-mark" aria-hidden="true">*</span><input name="place" maxlength="64" required dir="auto" placeholder="Building B · library desk"></label><label>Loan duration <span class="required-mark" aria-hidden="true">*</span><select name="duration" required><option value="">Choose duration</option><option>30 minutes</option><option>1 hour</option><option>2 hours</option><option>4 hours</option><option>1 day</option><option>3 days</option><option>1 week</option></select></label><label>Photo (optional)<input type="file" accept="image/*"></label><img id="preview" hidden alt="Item preview"><small>Use only an item photo. Avoid personal information. Offers are visible to other app users.</small><div role="alert" id="validation"></div><button class="primary">Publish offer</button></form>' +
    button("Cancel", "home");
  const f = $("form"),
    fields = f.elements,
    custom = fields.namedItem("custom"),
    type = fields.namedItem("type"),
    file = $("[type=file]");
  let count = 0;
  log("start");
  function missing() {
    return [...fields].find((x) => x.required && !x.value.trim());
  }
  const fieldNames = {type:"item type",custom:"item name",details:"description",place:"building and pickup point",duration:"loan duration"};
  function guide(el, msg) {
    if (!el) return;
    el.setAttribute("aria-describedby", "validation");
    el.parentElement.classList.add("guided");
    $("#validation").textContent = msg;
  }
  function dwell() {
    clearTimeout(ctx.timer);
    ctx.timer = setTimeout(() => {
      const el = missing();
      if (el) {
        log("hesitation", 12);
        guide(el, "Next: enter or select the " + fieldNames[el.name] + ".");
      }
    }, 12000);
  }
  dwell();
  f.oninput = (e) => {
    custom.parentElement.hidden = type.value !== "Other";
    custom.required = type.value === "Other";
    f.querySelectorAll(".guided").forEach((x) => x.classList.remove("guided"));
    for (const field of f.querySelectorAll("[aria-invalid], [aria-describedby=validation]")) {
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
    }
    $("#validation").textContent = "";
    dwell();
  };
  file.onchange = async () => {
    const prev = $("#preview");
    prev.hidden = true;
    try {
      const src = await photo(file.files[0]);
      if (src) {
        prev.src = src;
        prev.hidden = false;
      }
    } catch (e) {
      fail(e);
      file.value = "";
    }
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    const el = missing();
    if ($("form button").disabled) return;
    if (el) {
      count++;
      log(count === 1 ? "invalid" : "repeated error", count);
      guide(el, "Please enter or select the " + fieldNames[el.name] + ".");
      el.setAttribute("aria-invalid", "true");
      el.focus();
      if (count === 3 && !document.body.classList.contains("hc"))
        contrast(true, "auto contrast");
      return;
    }
    run($("form button"), async () => {
      const data = Object.fromEntries(new FormData(f));
      await call("market", {
        title: custom.required ? custom.value : data.type,
        details: data.details,
        place: data.place,
        duration: data.duration,
        photo: await photo(file.files[0]),
      });
      if (ctx.active) {
        log("published");
        draw("mine");
        announce("Offer published");
      }
    });
  };
}
