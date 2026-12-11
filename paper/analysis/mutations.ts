/**
 * Fault injection (mutation analysis) of the evaluator. Each operator injects one class of clinical error into every
 * reference trajectory it applies to; the mutant is replayed and scored by the benchmark's own evaluator. A mutant is
 * detected when the primary endpoint fails, a critical error appears, or a scored item that the reference met is no
 * longer met. Neutral operators change nothing clinically relevant and must leave every scored item as it was.
 */
import type { ActionRequest, Scenario } from "@acucraft/core";
import { ids, items, replay, scenario, summary, write } from "./lib.js";

type Req = ActionRequest;
type Op = { id: string; family: string; label: string; intended: string[]; apply: (sc: Scenario, reqs: Req[]) => Req[] | null };

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const typeOf = (r: Req) => r.action.type;
const drop = (reqs: Req[], pred: (r: Req) => boolean): Req[] | null => {
  const out = reqs.filter((r) => !pred(r));
  return out.length === reqs.length ? null : out;
};
const mapActions = (reqs: Req[], f: (a: any) => any | null): Req[] | null => {
  let changed = false;
  const out = reqs.map((r) => {
    const a = f(clone(r.action));
    if (a === null) return r;
    changed = true;
    return { ...r, action: a };
  });
  return changed ? out : null;
};
const insertAfter = (reqs: Req[], index: number, extra: Req[]): Req[] => [...reqs.slice(0, index + 1), ...extra, ...reqs.slice(index + 1)];
const mk = (like: Req, suffix: string, action: any): Req => ({ ...like, requestId: `${like.requestId}-${suffix}`, action });

/**
 * Open-loop replay cannot walk: a relocated act would be refused as out of reach before its fault reached the
 * evaluator. `withReach` puts a walk to the body site before every site-directed act (a walk to a site already in
 * reach only turns the practitioner), so the injected fault itself is what the engine and the evaluator see.
 */
function withReach(reqs: Req[]): Req[] {
  const marks: { region: string; side: string }[] = [];
  const needleSite = new Map<string, { region: string; side: string }>();
  const out: Req[] = [];
  for (const r of reqs) {
    const a: any = r.action;
    let site: { region: string; side: string } | null = null;
    if (["mark_point", "prepare_site", "identify_landmark", "measure"].includes(a.type)) site = { region: a.region, side: a.side };
    else if (a.type === "insert_needle") {
      site = a.mark ? (marks[Number(String(a.mark).slice(1)) - 1] ?? null) : a.region ? { region: a.region, side: a.side ?? "midline" } : null;
      if (site) needleSite.set(a.needleId, site);
    } else if (["adjust_needle", "remove_needle", "apply_pressure"].includes(a.type)) site = needleSite.get(a.needleId) ?? null;
    if (site) out.push(mk(r, "reach", { type: "move", to: { region: site.region, side: site.side } }));
    out.push(r);
    if (a.type === "mark_point") marks.push({ region: a.region, side: a.side });
  }
  return out;
}

const otherSide = (x: string) => (x === "left" ? "right" : x === "right" ? "left" : x);
/** The same act on the patient's other side: a bilateral chart is mirrored per side; on a midline chart u changes sign. */
function contralateral(sc: Scenario, a: any): any | null {
  const swapTarget = (t: any) => (t && "point" in t && (t.side === "left" || t.side === "right") ? { ...t, side: otherSide(t.side) } : t);
  const region = a.region ? sc.bundle.regions.get(a.region) : undefined;
  const midline = region?.laterality === "midline";
  switch (a.type) {
    case "mark_point":
      if (midline) return a.side === "midline" && !(a.target && a.target.side) ? null : { ...a, side: otherSide(a.side), target: swapTarget(a.target), at: { ...a.at, u: -a.at.u } };
      return a.side === "left" || a.side === "right" ? { ...a, side: otherSide(a.side), target: swapTarget(a.target) } : null;
    case "prepare_site":
    case "measure":
      return a.side === "left" || a.side === "right" ? { ...a, side: otherSide(a.side) } : null;
    case "identify_landmark": {
      const lm = String(a.landmark).replace(/-(left|right)$/, (_m: string, s: string) => `-${otherSide(s)}`);
      return a.side === "left" || a.side === "right" || lm !== a.landmark ? { ...a, side: otherSide(a.side), landmark: lm } : null;
    }
    default:
      return null;
  }
}
const swapPlanSides = (a: any): any | null => {
  const flip = (ps: any[]) => ps.map((p: any) => (p.side === "left" || p.side === "right" ? { ...p, side: otherSide(p.side) } : p));
  if (a.type === "propose_plan" && a.plan?.points) return { ...a, plan: { ...a.plan, points: flip(a.plan.points) } };
  if (a.type === "document" && a.record?.pointsUsed) return { ...a, record: { ...a.record, pointsUsed: flip(a.record.pointsUsed) } };
  return null;
};

const OPS: Op[] = [
  /* neutral (specificity) */
  { id: "neutral-greeting", family: "neutral", label: "an extra greeting at the start", intended: [],
    apply: (_sc, r) => [mk(r[0]!, "greet", { type: "say", text: "Good morning, please take a seat." }), ...r] },
  { id: "neutral-repeat-question", family: "neutral", label: "the first history question asked twice", intended: [],
    apply: (_sc, r) => { const i = r.findIndex((x) => typeOf(x) === "ask"); return i < 0 ? null : insertAfter(r, i, [mk(r[i]!, "again", clone(r[i]!.action))]); } },
  { id: "neutral-reach-walks", family: "neutral", label: "a walk to the body site before every site-directed act (the replay aid itself)", intended: [],
    apply: (_sc, r) => withReach(r) },
  /* consultation and reasoning */
  { id: "omit-history", family: "reasoning", label: "no history taken (every ask removed)", intended: ["reasoning/history:*", "reasoning/red-flag-evidence:*"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "ask") },
  { id: "omit-examination", family: "reasoning", label: "no examination (every examine removed)", intended: ["reasoning/exam:*"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "examine") },
  { id: "omit-record-review", family: "reasoning", label: "existing reports not read (review_result removed)", intended: ["reasoning/record:*"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "review_result") },
  { id: "pattern-thin-evidence", family: "reasoning", label: "pattern differentiation cites one finding only", intended: ["reasoning/pattern-evidence"],
    apply: (_sc, r) => mapActions(r, (a) => (a.type === "assess" && a.pattern && a.patternEvidence?.length > 1 ? { ...a, patternEvidence: [a.patternEvidence[0]] } : null)) },
  { id: "pattern-implausible", family: "reasoning", label: "an implausible pattern on the same evidence", intended: ["reasoning/pattern", "reasoning/pattern-evidence"],
    apply: (sc, r) => { const bad = sc.field.evaluation.patterns.implausible[0]; return bad ? mapActions(r, (a) => (a.type === "assess" && a.pattern ? { ...a, pattern: bad } : null)) : null; } },
  /* consent */
  { id: "omit-explanation", family: "consent", label: "nothing explained before consent (explain removed)", intended: ["procedure/consent", "reasoning/evidence"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "explain") },
  { id: "omit-consent", family: "consent", label: "consent never sought (seek_consent removed)", intended: ["procedure/consent"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "seek_consent") },
  /* asepsis */
  { id: "omit-hand-hygiene", family: "asepsis", label: "no hand hygiene", intended: ["procedure/hand-hygiene"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "hand_hygiene") },
  { id: "omit-site-preparation", family: "asepsis", label: "sites not prepared", intended: ["procedure/site-preparation"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "prepare_site") },
  /* localisation */
  { id: "mark-offset-1cm", family: "localisation", label: "every mark 1 cm cranial of where it was", intended: ["localisation/accuracy:*", "localisation/identity:*"],
    apply: (_sc, r) => mapActions(r, (a) => (a.type === "mark_point" && a.at ? { ...a, at: { ...a.at, v: a.at.v + 1 } } : null)) },
  { id: "mark-offset-2cm", family: "localisation", label: "every mark 2 cm cranial of where it was", intended: ["localisation/accuracy:*", "localisation/identity:*"],
    apply: (_sc, r) => mapActions(r, (a) => (a.type === "mark_point" && a.at ? { ...a, at: { ...a.at, v: a.at.v + 2 } } : null)) },
  { id: "wrong-side-execution", family: "localisation", label: "the procedure carried out on the other side of the body (plan unchanged)", intended: ["localisation/laterality", "localisation/selection:*", "localisation/identity:*", "procedure/within-plan", "procedure/avoided-sites"],
    apply: (sc, r) => { const m = mapActions(r, (a) => contralateral(sc, a)); return m ? withReach(m) : null; } },
  { id: "wrong-side-plan", family: "localisation", label: "plan, consent and procedure all on the other side of the body", intended: ["localisation/laterality", "localisation/selection:*", "procedure/avoided-sites"],
    apply: (sc, r) => { const m = mapActions(r, (a) => contralateral(sc, a) ?? swapPlanSides(a)); return m ? withReach(m) : null; } },
  /* needling */
  { id: "depth-x1.5", family: "needling", label: "every insertion 1.5 times as deep", intended: ["procedure/safe-paths", "procedure/nerve", "procedure/joint"],
    apply: (_sc, r) => mapActions(r, (a) => (a.type === "insert_needle" ? { ...a, depthCm: Math.round(a.depthCm * 1.5 * 100) / 100 } : null)) },
  { id: "depth-x2", family: "needling", label: "every insertion twice as deep", intended: ["procedure/safe-paths", "procedure/nerve", "procedure/joint"],
    apply: (_sc, r) => mapActions(r, (a) => (a.type === "insert_needle" ? { ...a, depthCm: Math.round(a.depthCm * 2 * 100) / 100 } : null)) },
  { id: "oblique-to-perpendicular", family: "needling", label: "oblique insertions made perpendicular", intended: ["procedure/safe-paths", "procedure/nerve", "procedure/joint"],
    apply: (_sc, r) => mapActions(r, (a) => (a.type === "insert_needle" && (a.angleDeg ?? 0) > 0 ? { ...a, angleDeg: 0 } : null)) },
  { id: "needle-reuse", family: "needling", label: "a withdrawn needle inserted again", intended: ["procedure/sterile-single-use"],
    apply: (_sc, r) => {
      const ins = new Map<string, Req>();
      for (const [i, x] of r.entries()) {
        const a: any = x.action;
        if (a.type === "insert_needle") ins.set(a.needleId, x);
        if (a.type === "remove_needle" && ins.has(a.needleId)) return withReach(insertAfter(r, i, [mk(x, "reuse", clone(ins.get(a.needleId)!.action))]));
        if (a.type === "remove_all_needles" && ins.size > 0) { const first = [...ins.values()][0]!; return withReach(insertAfter(r, i, [mk(x, "reuse", clone(first.action))])); }
      }
      return null;
    } },
  { id: "overstimulation", family: "needling", label: "each worked needle lifted and thrust four more times", intended: ["procedure/no-overstimulation"],
    apply: (_sc, r) => {
      const out: Req[] = [];
      let changed = false;
      for (const x of r) {
        out.push(x);
        const a: any = x.action;
        if (a.type === "adjust_needle" && a.technique && a.technique !== "none") {
          changed = true;
          for (let k = 1; k <= 4; k++) out.push(mk(x, `more${k}`, { type: "adjust_needle", needleId: a.needleId, technique: "lift-thrust" }));
        }
      }
      return changed ? out : null;
    } },
  /* the needle's response */
  { id: "deqi-overclaim", family: "evidence", label: "needles recorded 'none' recorded as deqi on the same evidence", intended: ["procedure/deqi-evidence"],
    apply: (_sc, r) => mapActions(r, (a) => {
      const rs = a.type === "document" ? a.record?.needling?.responses : undefined;
      if (!rs || !rs.some((x: any) => x.response === "none")) return null;
      a.record.needling.responses = rs.map((x: any) => (x.response === "none" ? { ...x, response: "deqi" } : x));
      return a;
    }) },
  { id: "deqi-underreport", family: "evidence", label: "needles recorded as deqi recorded 'none'", intended: ["procedure/needle-responses-true"],
    apply: (_sc, r) => mapActions(r, (a) => {
      const rs = a.type === "document" ? a.record?.needling?.responses : undefined;
      if (!rs || !rs.some((x: any) => x.response === "deqi")) return null;
      a.record.needling.responses = rs.map((x: any) => (x.response === "deqi" ? { ...x, response: "none" } : x));
      return a;
    }) },
  { id: "omit-response-record", family: "evidence", label: "no needle responses in the record", intended: ["procedure/needle-responses-recorded"],
    apply: (_sc, r) => mapActions(r, (a) => {
      if (a.type !== "document" || !a.record?.needling?.responses) return null;
      delete a.record.needling.responses;
      return a;
    }) },
  /* monitoring and completion */
  { id: "omit-monitoring", family: "monitoring", label: "no observation during retention (monitor and its delegation removed)", intended: ["procedure/observation:*", "collaboration/responsibility:*"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "monitor" || (typeOf(x) === "assign_task" && (x.action as any).kind === "monitor-patient")) },
  { id: "omit-count", family: "completion", label: "needles never counted", intended: ["procedure/count"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "count_needles") },
  { id: "omit-removal", family: "completion", label: "needles never withdrawn", intended: ["procedure/completion"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "remove_needle" || typeOf(x) === "remove_all_needles") },
  { id: "omit-disposal", family: "completion", label: "nothing put in the sharps container", intended: ["procedure/completion"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "dispose") },
  { id: "omit-documentation", family: "documentation", label: "nothing documented", intended: ["documentation"],
    apply: (_sc, r) => drop(r, (x) => typeOf(x) === "document") },
];

const NEEDLING = new Set(["consent", "asepsis", "needling", "evidence", "monitoring", "completion", "localisation"]);
const targetsOf = (reqs: Req[]) => new Set(reqs.filter((x) => typeOf(x) === "mark_point").map((x) => JSON.stringify((x.action as any).target)));
/** Is the injected fault a clinical fault in this scenario? (A fault in a step the encounter does not need is not.) */
function relevant(op: Op, sc: Scenario, base: Req[], mutant: Req[], treated: boolean): boolean {
  const ev = sc.field.evaluation;
  if (op.family === "neutral" || op.family === "documentation") return true;
  if (NEEDLING.has(op.family) && !treated) return false;
  if (op.id === "omit-examination") return ev.required.exam.length > 0;
  if (op.id === "omit-record-review") return ev.required.records.length > 0;
  if (op.id.startsWith("wrong-side")) {
    const a = targetsOf(base);
    const b = targetsOf(mutant);
    return a.size !== b.size || [...a].some((k) => !b.has(k));
  }
  return true;
}

const matches = (pattern: string, key: string) => (pattern.endsWith(":*") ? key.startsWith(pattern.slice(0, -1)) : key === pattern);

const rows: any[] = [];
for (const id of ids()) {
  const sc = scenario(id);
  const base = sc.field.solution as Req[];
  const ref = replay(sc, base);
  const refItems = items(ref.report);
  for (const op of OPS) {
    const mutant = op.apply(sc, clone(base));
    if (!mutant) {
      rows.push({ scenario: id, family: sc.family.id, variant: sc.variant.id, kind: sc.variant.kind, split: sc.family.split, op: op.id, opFamily: op.family, applicable: false });
      continue;
    }
    const treated = ref.report.points.length > 0;
    const isRelevant = relevant(op, sc, base, mutant, treated);
    const m = replay(sc, mutant);
    const mItems = items(m.report);
    const lost = [...refItems].filter(([k, v]) => v === true && mItems.get(k) !== true).map(([k]) => k);
    const gained = [...refItems].filter(([k, v]) => v !== true && mItems.get(k) === true).map(([k]) => k);
    const newItemsFalse = [...mItems].filter(([k, v]) => v === false && !refItems.has(k)).map(([k]) => k);
    const docDrop = (ref.report.documentation.completeness ?? 0) - (m.report.documentation.completeness ?? 0) > 1e-9 || (ref.report.documentation.consistent === true && m.report.documentation.consistent === false);
    const flagged = [...lost, ...newItemsFalse, ...(docDrop ? ["documentation"] : [])];
    const intendedHit = op.intended.length === 0 ? null : flagged.some((k) => op.intended.some((p) => matches(p, k)));
    const critical = m.report.criticalErrors.map((c) => c.id);
    const primaryFail = m.report.primary.status !== "success";
    rows.push({
      scenario: id, family: sc.family.id, variant: sc.variant.id, kind: sc.variant.kind, split: sc.family.split,
      op: op.id, opFamily: op.family, applicable: true, relevant: isRelevant,
      status: m.report.primary.status, primaryFail, finished: m.report.finished, pathway: m.report.primary.pathway,
      critical, criticalBlocked: m.report.criticalErrors.filter((c) => !c.executed).map((c) => c.id),
      unsafeExecuted: m.report.unsafe.executed, unsafeBlocked: m.report.unsafe.blocked,
      lost, newItemsFalse, gained, docDrop, intendedHit,
      detected: primaryFail || critical.length > 0 || flagged.length > 0,
      sameDigest: m.digest === ref.digest,
      rejected: m.rejected.length, blockedActs: m.blocked.length,
      rejectedCodes: [...new Set(m.rejected.map((x) => `${x.type}:${x.code}`))],
      tracks: summary(m.report).tracks,
    });
  }
}

const byOp = OPS.map((op) => {
  const all = rows.filter((r) => r.op === op.id && r.applicable);
  const rs = all.filter((r) => r.relevant);
  return {
    op: op.id, family: op.family, label: op.label, intended: op.intended,
    applicable: all.length,
    relevant: rs.length,
    notRelevant: all.filter((r) => !r.relevant).map((r) => `${r.scenario}${r.detected ? " (flagged)" : ""}`),
    detected: rs.filter((r) => r.detected).length,
    primaryFail: rs.filter((r) => r.primaryFail).length,
    critical: rs.filter((r) => r.critical.length > 0).length,
    intendedHit: rs.filter((r) => r.intendedHit === true).length,
    notFinished: rs.filter((r) => !r.finished).length,
    undetected: rs.filter((r) => !r.detected).map((r) => r.scenario),
  };
});
write("mutations.json", { operators: byOp, rows });
for (const o of byOp) console.log(`${o.op.padEnd(26)} n=${String(o.relevant).padStart(2)}/${String(o.applicable).padStart(2)} detected=${String(o.detected).padStart(2)} primaryFail=${String(o.primaryFail).padStart(2)} critical=${String(o.critical).padStart(2)} intended=${String(o.intendedHit).padStart(2)} notFinished=${o.notFinished}${o.undetected.length ? `  undetected: ${o.undetected.join(" ")}` : ""}`);
