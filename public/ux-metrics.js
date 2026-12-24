// Only opt-in, whitelisted telemetry. No identity, text, item, location or messages.
const paths = { borrow: ["needs","location","reviewNeed"], offer: ["lend"] };
export const consent = () => localStorage.getItem("fazza-phase4-analytics") === "yes";
export function setConsent(on) { localStorage.setItem("fazza-phase4-analytics", on ? "yes" : "no"); }
export function createTracker(write, enabled = consent, now = Date.now, uuid = () => crypto.randomUUID()) {
  let flow = null;
  const emit = (kind, screen, value = 0, attempt = flow?.id || uuid()) => {
    if (!enabled()) return;
    const event = { id: uuid(), attempt, kind, screen, value };
    Promise.resolve().then(() => write(event)).catch(() => {});
  };
  const close = (kind, page) => {
    if (!flow) return;
    emit(kind, page, kind === "complete" ? Math.min(86400, Math.max(0, Math.round((now()-flow.start)/1000))) : 0);
    flow = null;
  };
  return {
    navigate(previous, next) {
      if (!enabled()) { flow = null; return; }
      if (next === "activity") return;
      if (flow && !paths[flow.name].includes(next)) close("abandon", flow.last);
      const name = Object.keys(paths).find(k => paths[k].includes(next));
      if (!name) return;
      if (!flow) { flow = {id:uuid(), name, start:now(), last:next}; emit("start", next); }
      if (previous !== "activity" || flow.last !== next) emit("view", next);
      flow.last = next;
    },
    event(page, kind, value) {
      if (flow && ["post","edit","published"].includes(kind)) { close("complete", page); return; }
      if (flow && kind === "repeated error") emit("repeat", page, 1);
      if (flow && kind === "invalid") emit("error", page, 1);
      if (flow && kind === "hesitation") emit("hesitate", page, 1);
      if (["manual contrast","auto contrast"].includes(kind) && value === 1 && flow && paths[flow.name].includes(page)) emit(kind === "auto contrast" ? "autoContrast" : "manualContrast", page, 1);
    },
    feedback(sentiment, sus) { const id=uuid(); emit("feedback","feedback",sentiment,id); if (sus !== null) emit("sus","feedback",sus,id); }
  };
}
export const susScore = answers => answers.reduce((sum, n, i) => sum + (i % 2 === 0 ? n-1 : 5-n), 0)*2.5;
export const susQuestions = [
  "I think that I would like to use this system frequently.",
  "I found the system unnecessarily complex.",
  "I thought the system was easy to use.",
  "I think that I would need the support of a technical person to be able to use this system.",
  "I found the various functions in this system were well integrated.",
  "I thought there was too much inconsistency in this system.",
  "I would imagine that most people would learn to use this system very quickly.",
  "I found the system very cumbersome to use.",
  "I felt very confident using the system.",
  "I needed to learn a lot of things before I could get going with this system."
];
