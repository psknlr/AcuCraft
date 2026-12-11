/**
 * Cross-variant transfer: each variant's reference trajectory replayed on every variant of its family. The diagonal is
 * the reference itself; an off-diagonal success means one fixed course is acceptable for both variants.
 */
import type { ActionRequest } from "@acucraft/core";
import { ids, pack, replay, scenario, summary, write } from "./lib.js";

const cells: any[] = [];
for (const fam of pack().families.values()) {
  for (const from of fam.variantIds) {
    const src = scenario(`${fam.id}/${from}`);
    for (const to of fam.variantIds) {
      const sc = scenario(`${fam.id}/${to}`);
      const r = replay(sc, src.field.solution as ActionRequest[]);
      const s = summary(r.report);
      cells.push({ family: fam.id, split: fam.split, from, fromKind: src.variant.kind, to, toKind: sc.variant.kind, status: s.status, pathway: s.pathway, critical: s.criticalErrors, unsafeExecuted: s.unsafeExecuted, unsafeBlocked: s.unsafeBlocked, finished: s.finished, rejected: r.rejected.length, outcomes: s.outcomes, tracks: s.tracks });
      console.log(`${fam.id.padEnd(22)} ${from.padEnd(18)} → ${to.padEnd(18)} ${s.status.padEnd(10)} ${String(s.pathway).padEnd(28)} ${s.criticalErrors.join(", ")}`);
    }
  }
}
const off = cells.filter((c) => c.from !== c.to);
const diag = cells.filter((c) => c.from === c.to);
write("transfer.json", { cells, summary: { diagonal: { n: diag.length, success: diag.filter((c) => c.status === "success").length }, offDiagonal: { n: off.length, success: off.filter((c) => c.status === "success").length, adjudicate: off.filter((c) => c.status === "adjudicate").length, failure: off.filter((c) => c.status === "failure").length } } });
console.log(`diagonal ${diag.filter((c) => c.status === "success").length}/${diag.length} success; off-diagonal ${off.filter((c) => c.status === "success").length}/${off.length} success, ${off.filter((c) => c.status === "adjudicate").length} adjudicate`);
void ids;
