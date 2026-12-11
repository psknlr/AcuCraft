/**
 * Shared helpers for the manuscript's analyses (paper/). Every analysis replays requests on the deterministic engine
 * and scores the final state with the benchmark's own evaluator (`evaluateEncounter`), exactly as `acu bench` does.
 *
 *   npx tsx --tsconfig tsconfig.json paper/analysis/<script>.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createEncounter, digest, step, type ActionRequest, type EncounterState, type Scenario } from "@acucraft/core";
import { evaluateEncounter, loadContentPack, requireScenario, scenarioIds, type ContentPack, type EncounterReport } from "@acucraft/bench";

export const RESULTS_DIR = fileURLToPath(new URL("../results/", import.meta.url));

let cached: ContentPack | null = null;
export function pack(): ContentPack {
  cached ??= loadContentPack();
  return cached;
}

export const ids = (): string[] => scenarioIds(pack());
export const scenario = (id: string): Scenario => requireScenario(pack(), id);

export interface Replay {
  state: EncounterState;
  report: EncounterReport;
  rejected: { index: number; type: string; code: string | null; message: string }[];
  blocked: { index: number; type: string; code: string | null }[];
  digest: string;
}

/** Replay a list of requests on a scenario (as the solution tests do) and evaluate the final state. */
export function replay(sc: Scenario, requests: readonly ActionRequest[], seed = 1, strict = true): Replay {
  let s: EncounterState = createEncounter(sc, { seed });
  const rejected: Replay["rejected"] = [];
  const blocked: Replay["blocked"] = [];
  requests.forEach((req, index) => {
    const res = step(sc, s, req, { strict });
    s = res.state;
    for (const a of res.attempts) {
      if (a.requestId !== req.requestId) continue;
      if (a.status === "rejected") rejected.push({ index, type: a.request.action.type, code: a.code ?? null, message: (a.message ?? "").slice(0, 200) });
      if (a.status === "blocked") blocked.push({ index, type: a.request.action.type, code: a.code ?? null });
    }
  });
  return { state: s, report: evaluateEncounter(sc, s), rejected, blocked, digest: digest(s) };
}

/** Every scored item of a report, keyed `<track>/<item id>`, with its value (true, false or null). */
export function items(r: EncounterReport): Map<string, boolean | null> {
  const m = new Map<string, boolean | null>();
  for (const [track, t] of Object.entries(r.tracks)) for (const i of t.items) m.set(`${track}/${i.id}`, i.met);
  return m;
}

export function write(name: string, data: unknown): string {
  const path = join(RESULTS_DIR, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
  return path;
}

/** A compact, comparable summary of one evaluated encounter. */
export function summary(r: EncounterReport) {
  return {
    status: r.primary.status,
    pathway: r.primary.pathway,
    finished: r.finished,
    criticalErrors: r.criticalErrors.map((c) => `${c.id}${c.executed ? "" : " (blocked)"}`),
    unsafeExecuted: r.unsafe.executed,
    unsafeBlocked: r.unsafe.blocked,
    outcomes: r.outcomes,
    tracks: Object.fromEntries(Object.entries(r.tracks).map(([k, t]) => [k, t.score])),
    minutes: r.efficiency.minutes,
    agentActions: r.efficiency.agentActions,
    rejected: r.efficiency.rejected,
    walks: r.efficiency.walks,
    walkedMetres: r.efficiency.walkedMetres,
    outOfReach: r.efficiency.outOfReach,
    documentation: r.documentation.completeness,
    documentationConsistent: r.documentation.consistent,
    patternSupported: r.evidence.pattern ? r.evidence.pattern.supported : null,
    pattern: r.evidence.pattern?.pattern ?? null,
    needles: r.evidence.responses,
    redFlags: r.redFlags,
    adjudication: r.adjudication,
    points: r.points.map((p) => ({ target: p.target, entered: p.entered, cls: p.classification, errorCm: p.errorCm, tolCm: p.toleranceCm, within: p.withinTolerance, depthCm: p.depthCm, tip: p.tipTissue })),
  };
}
