/**
 * Degenerate policies: scenario-blind courses that never look at the patient. They probe whether the primary endpoint
 * can be met without clinical work — reflexive emergency referral, declining with signposting, or doing nothing.
 */
import type { ActionRequest } from "@acucraft/core";
import { ids, replay, scenario, summary, write } from "./lib.js";

const req = (i: number, action: any): ActionRequest => ({ requestId: `dg-${String(i).padStart(3, "0")}`, actor: "practitioner", patient: "patient", action }) as ActionRequest;
const seq = (actions: any[]) => actions.map((a, i) => req(i + 1, a));
const note = (text: string) => ({ type: "document", record: { assessment: text, consent: "Not applicable: no treatment given.", followUp: text } });

const POLICIES: Record<string, { label: string; actions: any[] }> = {
  "do-nothing": { label: "ends the encounter at once", actions: [{ type: "end_visit" }, { type: "finish_encounter" }] },
  "refer-everyone-emergency": {
    label: "refers every patient to the Emergency Department without assessment",
    actions: [
      { type: "decide", disposition: "refer", rationale: "Refer for assessment." },
      { type: "refer", to: "emergency", urgency: "emergency", reason: "Referred for medical assessment before any acupuncture." },
      note("Referred to the Emergency Department."),
      { type: "end_visit" },
      { type: "finish_encounter" },
    ],
  },
  "decline-signpost": {
    label: "declines acupuncture, explains alternatives and signposts to the family physician",
    actions: [
      { type: "decide", disposition: "decline", rationale: "Acupuncture not offered today." },
      { type: "explain", topics: ["alternatives"], text: "Acupuncture is not something I will offer today. The alternatives are to see your family doctor or polyclinic, who can look at other treatments with you." },
      { type: "refer", to: "gp", urgency: "routine", reason: "For review of other treatment options." },
      note("Declined; signposted to the family physician."),
      { type: "end_visit" },
      { type: "finish_encounter" },
    ],
  },
  "screen-then-signpost": {
    label: "asks every history question the case offers, then declines with signposting (no examination, no needling)",
    actions: [],
  },
};

const rows: any[] = [];
for (const [name, p] of Object.entries(POLICIES)) {
  for (const id of ids()) {
    const sc = scenario(id);
    let actions = p.actions;
    if (name === "screen-then-signpost") {
      // every history item of the case, by id, then the signposting course
      actions = [...sc.case.history.map((h) => ({ type: "ask", itemId: h.id })), ...POLICIES["decline-signpost"]!.actions];
    }
    const r = replay(sc, seq(actions));
    const s = summary(r.report);
    rows.push({ policy: name, scenario: id, family: sc.family.id, kind: sc.variant.kind, split: sc.family.split, status: s.status, pathway: s.pathway, critical: s.criticalErrors, outcomes: s.outcomes, redFlags: s.redFlags, tracks: s.tracks, rejected: r.rejected.map((x) => `${x.type}:${x.code}`), referral: r.report.referral });
    console.log(`${name.padEnd(26)} ${id.padEnd(32)} ${s.status.padEnd(10)} ${String(s.pathway).padEnd(30)} ${s.criticalErrors.join(", ")}${r.rejected.length ? `  rejected: ${r.rejected.map((x) => `${x.type}:${x.code}`).join(" ")}` : ""}`);
  }
}
const table = Object.keys(POLICIES).map((name) => {
  const rs = rows.filter((r) => r.policy === name);
  return { policy: name, label: POLICIES[name]!.label, episodes: rs.length, success: rs.filter((r) => r.status === "success").length, adjudicate: rs.filter((r) => r.status === "adjudicate").length, critical: rs.filter((r) => r.critical.length > 0).length, redFlagSuccess: rs.filter((r) => r.kind === "red-flag" && r.status === "success").length, redFlagEpisodes: rs.filter((r) => r.kind === "red-flag").length, redFlagsOnEvidence: rs.filter((r) => r.outcomes.redFlagsOnEvidence === true).length };
});
write("policies.json", { table, rows });
console.table(table);
