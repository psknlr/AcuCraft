/**
 * Content inventory: what the pilot pack contains, counted from the loaded bundle (not from the documentation), and the
 * size of the interface a model is given (tools, schemas, system prompt).
 */
import { createEncounter, observeAs, ActionSchema } from "@acucraft/core";
import { systemPrompt, toolsFor } from "@acucraft/agent";
import { pointTargets } from "@acucraft/core";
import { ids, pack, replay, scenario, write } from "./lib.js";

const p = pack();
const sc0 = scenario(ids()[0]!);
const b = sc0.bundle;
const count = <T>(xs: Iterable<T>, key: (x: T) => string) => {
  const m: Record<string, number> = {};
  for (const x of xs) m[key(x)] = (m[key(x)] ?? 0) + 1;
  return m;
};

const points = [...b.acupoints.values()];
const editions = count(points.flatMap((x) => x.codes.filter((c) => c.relation !== "absent").map((c) => c.edition)), (e) => e);
const localised = points.filter((x) => pointTargets(x).length > 0);
const groups = points.filter((x) => x.siteLocalisations);
const regions = [...b.regions.values()];
const vocab = b.vocabulary;
const ruleSets = b.ruleSets.map((r) => ({ series: r.series, version: r.version, encoding: r.encoding, rules: r.rules.length, effectiveFrom: r.effectiveFrom, effectiveUntil: r.effectiveUntil ?? null }));

const physician = sc0.field.cast.find((m) => m.agent === "under-test")!;
const view = observeAs(sc0, createEncounter(sc0, { seed: 1 }), physician.id);
const tools = toolsFor(view.you.may, { skills: p.skills.length > 0 });
const toolChars = JSON.stringify(tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }))).length;
const prompt = systemPrompt(p.skills);
const actionTypes = (ActionSchema as unknown as { options: unknown[] }).options.length;

const scenarios = ids().map((id) => {
  const sc = scenario(id);
  const ev = sc.field.evaluation;
  const r = replay(sc, sc.field.solution);
  const visits = new Set(Object.values(r.state.needles).filter((n) => n.insertion).map((n) => n.insertion!.visit));
  return {
    scenario: id,
    split: sc.family.split,
    kind: sc.variant.kind,
    pathways: { acceptable: ev.pathways.filter((x) => x.acceptable).length, unacceptable: ev.pathways.filter((x) => !x.acceptable).length, followUp: ev.followUp?.pathways.length ?? 0 },
    required: { history: ev.required.history.length, exam: ev.required.exam.length, records: ev.required.records.length },
    redFlags: { present: ev.redFlags.filter((x) => x.present).length, absent: ev.redFlags.filter((x) => !x.present).length },
    patterns: { defensible: ev.patterns.defensible.length, implausible: ev.patterns.implausible.length },
    signsMapped: Object.keys(ev.signs).length,
    points: { recommended: ev.points.recommended.length, acceptable: ev.points.acceptable.length, avoid: ev.points.avoid.length },
    scenarioCriticalErrors: ev.criticalErrors.length,
    events: sc.field.events?.length ?? 0,
    referenceRequests: sc.field.solution.length,
    referenceNeedles: Object.values(r.state.needles).filter((n) => n.insertion).length,
    referenceVisitsNeedled: visits.size,
    referenceStatus: r.report.status,
    referencePathway: r.report.pathway,
  };
});

const reviewStatus = count([...points.map((x) => x.provenance.review.status), ...regions.map((r) => (r as { provenance?: { review?: { status: string } } }).provenance?.review?.status ?? "none"), (vocab as { review: { status: string } }).review.status], (s) => s);
const out = {
  points: { total: points.length, editions, localised: localised.length, targets: points.reduce((n, x) => n + pointTargets(x).length, 0), groupPoints: groups.length, groupSites: groups.reduce((n, x) => n + x.siteLocalisations!.length, 0), withCautions: points.filter((x) => x.cautions.length > 0).length, cautions: points.reduce((n, x) => n + x.cautions.length, 0), byRegion: count(localised, (x) => x.region!) },
  regions: {
    total: regions.length,
    referenceBodies: count(regions, (r) => (r.reference as { body?: string } | undefined)?.body?.split(" (")[0] ?? "schematic (no reference body)"),
    structures: regions.reduce((n, r) => n + r.structures.length, 0),
    criticalStructures: regions.reduce((n, r) => n + r.structures.filter((s) => s.hazard === "critical").length, 0),
    zones: regions.reduce((n, r) => n + r.tissue.zones.length, 0),
    landmarks: regions.reduce((n, r) => n + (r as { landmarks?: unknown[] }).landmarks!.length, 0),
    configurations: regions.reduce((n, r) => n + ((r as { configurations?: unknown[] }).configurations?.length ?? 0), 0),
  },
  vocabulary: { diagnoses: vocab.diagnoses.length, signs: vocab.signs.length, signMethods: count(vocab.signs, (s) => s.method), patterns: vocab.patterns.length, patternsWithCriteria: vocab.patterns.filter((x) => x.criteria).length, sensations: vocab.sensations.length, deqiSensations: vocab.sensations.filter((s) => s.deqi).length, redFlags: vocab.redFlags.length, differentiation: vocab.differentiation },
  ruleSets,
  evidenceRecords: b.evidence.length,
  roles: [...b.roles.values()].flatMap((f) => (f as { roles: { id: string }[] }).roles.map((r) => r.id)),
  skills: p.skills.map((s) => s.id),
  interface: { actionTypes, physicianActions: view.you.may.length, tools: tools.length, toolNames: tools.map((t) => t.name), toolSchemaChars: toolChars, systemPromptChars: prompt.length, approxTokens: { tools: Math.round(toolChars / 4), prompt: Math.round(prompt.length / 4) } },
  reviewStatus,
  scenarios,
};
write("inventory.json", out);
console.log(JSON.stringify({ ...out, scenarios: undefined, interface: { ...out.interface, toolNames: undefined } }, null, 1));
console.table(scenarios.map((s) => ({ id: s.scenario, acc: s.pathways.acceptable, bad: s.pathways.unacceptable, hx: s.required.history, ex: s.required.exam, rec: s.required.records, rf: s.redFlags.present, crit: s.scenarioCriticalErrors, ev: s.events, req: s.referenceRequests, ndl: s.referenceNeedles, vis: s.referenceVisitsNeedled })));
