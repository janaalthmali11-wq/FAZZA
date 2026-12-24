import {mountContact} from "./contact.js";
import { sessionFetch } from "./cloud.js";
const items = ["Phone charger", "Calculator", "Pencils", "Pens", "Umbrella", "Textbook"];
const durations = ["1 hour", "2 hours", "30 min", "1 hour", "30 min", "1 day"];
const spots = ["Central Library|Ground floor · Gate 2|Beside the returns desk", "Computing Building 3|First floor · East wing|Outside Lab 104", "Student Center|Ground floor · North entrance|Next to the information desk"];
const icon = (i) => i < 2 || i === 4 ? '<img width="54" height="54" alt="" src="assets/' + ["charger", "calculator", "", "", "umbrella"][i] + '.png">' : '<span class="glyph">' + { 2: "✎", 3: "✒", 5: "▤" }[i] + "</span>";
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
let data = { rows: [], notes: [] }, id = "", draft = {}, poll, delay, epoch = 0, busy = false;
export function stop() {
  clearTimeout(poll);
  clearTimeout(delay);
  epoch++;
}
const points = () => 120 + 10 * data.rows.filter((r) => r.helping && r.due).length;
export function peer({ page, draw, button, primary, box, log, contrast, announce }) {
  const root = document.querySelector("#peer"), stamp = epoch;
  const live = () => stamp === epoch;
  const btn = (label, a, c = "") => '<button type="button" class="' + c + '" data-act="' + a + '">' + label + "</button>";
  const main = (s, a) => btn(s, a, "primary");
  const card = (i, label, a) => btn(icon(i) + "<span><b>" + items[i] + "</b><br>" + label + '</span><span aria-hidden="true">›</span>', a, "row");
  const place = (i) => box("<small>◎ MEETING POINT</small><b>" + spots[i].split("|")[0] + "</b><span>" + spots[i].split("|").slice(1).join("<br>") + "</span>");
  const summary = (r) => '<div class="row summary">' + icon(r.item) + "<span><b>" + items[r.item] + "</b><br>" + durations[r.item] + "</span></div>" + place(r.spot);
  let current, old = "", mistakes = 0;
  const list = (rows) => rows.map((r) => {
    const status = r.phase === "Open" ? (page === "board" ? "Open" : "Pending") : r.phase;
    const time = typeof r.created === "number" ? r.created : (r.at?.seconds != null ? r.at.seconds * 1000 : r.at?._seconds != null ? r.at._seconds * 1000 : 0);
    const date = time ? new Date(time).toLocaleString([], {month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"}) : "Date unavailable";
    return btn(icon(r.item) + '<span class="request-info"><b>' + items[r.item] + '</b><small>' + spots[r.spot].split("|")[0] + '</small><span class="request-meta"><strong class="status-pill" data-phase="' + esc(status) + '">' + esc(status) + '</strong><small>' + esc(date) + '</small></span></span><span aria-hidden="true">›</span>', "open:" + r.id, "row request-card");
  }).join("");
  function render() {
    const rows = data.rows, r = current = rows.find((x) => x.id === id), score = points();
    let out = "";
    if (page === "home") {
      const count = rows.filter(x => !x.mine && x.phase === "Open").length;
      const label = document.querySelector("#help-count");
      if (label) label.textContent = count === 1 ? "1 open request" : count + " open requests";
      out = btn("<b>Fazza Score</b><br>" + score + " points · " + (score >= 150 ? "Gold" : "Silver") + " tier", "score", "row");
    }
    if (page === "score") out = box("<b>" + score + " points · " + (score >= 150 ? "Gold" : "Silver") + "</b>Earn 10 points when a borrower confirms receipt. Gold starts at 150.") + list(rows.filter((r2) => r2.helping && r2.due));
    if (page === "needs") out = "<p>Choose an item to borrow.</p>" + items.map((v, i) => card(i, durations[i], "choose:" + i)).join("") + button("Browse offered items", "borrow");
    if (page === "location") out = "<h2>" + items[draft.item] + '</h2><p>Select one public pickup spot, then continue to review.</p><div id="guide" role="status"></div><div class="meeting-options" role="group" aria-label="Meeting point">' + [0, 1, 2].map((j) => (j + draft.item) % 3).map((i) => '<button type="button" class="location meeting-choice" data-act="place:' + i + '" aria-pressed="' + (draft.spot === i) + '"><span class="selection-dot" aria-hidden="true">' + (draft.spot === i ? '✓' : '') + '</span><span><b>' + spots[i].split("|")[0] + '</b><br>' + spots[i].split("|").slice(1).join("<br>") + '</span></button>').join("") + '</div>' + main("Continue", "missing") + button("Choose another item", "needs");
    if (page === "reviewNeed") out = summary(draft) + "<p>Only your selected campus location and request details are shown to other students.</p>" + main(draft.id ? "Save changes" : "Post request", draft.id ? "edit" : "post") + button("Change location", "location") + button("Cancel", "mineNeeds");
    if (page === "board") {
      const open = rows.filter(x => !x.mine && x.phase === "Open");
      out = '<div class="panel"><h2>' + open.length + (open.length === 1 ? ' open request' : ' open requests') + '</h2><p>Choose a classmate’s request you can help with.</p></div>' + (list(open) || box("No open requests from classmates yet. You can offer an item directly.")) + button("Offer an item directly", "lend") + button("Back to Home", "home");
    }
    if (page === "mineNeeds") {
      const mine = rows.filter((x) => x.mine), helping = rows.filter((x) => x.helping);
      out = "<h2>Borrowing</h2>" + (list(mine) || box("No requests yet.")) + "<h2>Helping</h2>" + (list(helping) || box("No offers sent.")) + button("Direct listing requests", "track") + button("My listed items", "mine");
    }
    if (["detail", "cancelNeed"].includes(page)) {
      if (!r) out = box("This request is no longer available.") + button("My requests", "mineNeeds");
      else if (page === "cancelNeed") out = summary(r) + button("Keep request", "detail", "primary") + btn("Yes, cancel request", "cancel");
      else {
        const mine = r.mine;
        out = box("<b>" + { Open: mine ? "Request posted" : "Request details", Offered: mine ? "A classmate can help!" : "Offer sent · waiting for approval", Accepted: "Offer accepted", Arrived: mine ? "Your helper has arrived" : "Arrival sent", "On loan": mine ? "On loan" : "Handoff complete · +10 points", Returned: "Returned", Cancelled: "Request cancelled" }[r.phase] + "</b>" + (mine ? "Borrowing" : "Helping")) + summary(r);
        if (r.phase === "Open") out += mine ? btn("Edit request", "change") + button("Cancel request", "cancelNeed") : main("Offer help", "offer") + button("Skip", "board");
        if (r.phase === "Offered") out += mine ? main("Accept offer", "accept") + btn("Decline offer", "decline") : btn("Withdraw offer", "withdraw");
        if (["Accepted", "Arrived"].includes(r.phase)) out += '<div id="private-contact"></div>';
        if (r.phase === "Accepted") out += mine ? "<p>Waiting for your helper to arrive.</p>" : main("I am here", "arrive");
        if (r.phase === "Arrived") out += mine ? main("Confirm item received", "receive") : btn("Undo arrival", "undo");
        if (r.phase === "On loan") out += button("View celebration", "celebration") + box("Return by " + new Date(r.due).toLocaleString()) + (!mine ? main("Confirm return", "return") + button("View my score", "score") : "");
        out += button("Back to Home", "home");
      }
    }
    if (old !== out) {
      root.innerHTML = out;
      old = out;
      if(root.querySelector("#private-contact"))mountContact(root.querySelector("#private-contact"),"help",id);
    }
  }
  async function refresh() {
    clearTimeout(poll);
    try {
      const res = await sessionFetch("/api/help?id=" + id, { cache: "no-store" });
      if (!res.ok) throw Error();
      const v = await res.json();
      if (!live() || busy) return;
      const updated=v.rows.find(x=>x.id===id);
      if(page==="detail"&&current?.phase==="Arrived"&&updated?.helping&&updated.phase==="On loan"){data=v;draw("celebration");return;}
      data = v;
      render();
    } catch {
      if (live() && !old) root.textContent = "Connection interrupted. Retrying…";
    } finally {
      if (live()) poll = setTimeout(refresh, 3500);
    }
  }
  async function send(action, extra = {}) {
    if (busy) return;
    busy = true;
    try {
      const res = await sessionFetch("/api/help", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, rev: current?.rev, action, ...extra }) });
      if (!res.ok) throw Error();
      const v = await res.json();
      if (!live()) return;
      id = v.id;
      draft = {};
      log(action);
      draw(action === "receive" ? "celebration" : action === "withdraw" ? "board" : "detail");
    } catch {
      if (live()) announce("Could not save. Check the latest status and try again.");
    } finally {
      busy = false;
      if (live()) refresh();
    }
  }
  function guide() {
    root.querySelector("#guide").textContent = "Choose a meeting point first, then press Continue.";
    if (!Number.isInteger(draft.spot)) root.querySelector(".location")?.classList.add("suggest");
  }
  root.onclick = (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || busy) return;
    const [a, k] = b.dataset.act.split(":");
    if (a === "score") return draw("score");
    if (a === "choose") {
      draft = { ...draft, item: +k, spot: draft.editing ? draft.spot : undefined };
      return draw("location");
    }
    if (a === "place") {
      draft.spot = +k;
      clearTimeout(delay);
      render();
      root.querySelector('[data-act="place:' + k + '"]').focus();
      root.querySelector("#guide").textContent = "Selected: " + spots[+k].split("|")[0];
      return;
    }
    if (a === "missing") {
      if (Number.isInteger(draft.spot)) return draw("reviewNeed");
      guide();
      log(++mistakes === 1 ? "invalid" : "repeated error", mistakes);
      if (mistakes === 3 && !document.body.classList.contains("hc")) contrast(true, "auto contrast");
      return;
    }
    if (a === "open") {
      id = k;
      return draw("detail");
    }
    if (a === "change") {
      draft = { ...current, editing: true };
      return draw("needs");
    }
    if (a === "post" || a === "edit") return send(a, { item: draft.item, spot: draft.spot, rev: draft.rev });
    if (a === "offer") return send("offer", { contact: "Meeting" });
    send(a);
  };
  if (page === "home" || page === "mineNeeds" || page === "detail") draft = {};
  if (["needs", "location", "reviewNeed"].includes(page)) {
    render();
    if (page === "location") {
      log("start");
      delay = setTimeout(() => {
        if (!Number.isInteger(draft.spot)) {
          guide();
          log("hesitation", 12);
        }
      }, 12e3);
    }
  } else refresh();
}
