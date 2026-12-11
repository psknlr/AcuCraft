/**
 * Seed robustness, determinism and replay fidelity. The encounter seed draws the palpation error of each landmark
 * (2.5 mm) and the tape error of each segment (1.5 %), and any field event with probability below 1 (none in the
 * pilot pack). The protocol agent localises from what it palpates and measures, so the seed moves its needles;
 * the reference trajectory marks fixed coordinates.
 */
import { performance } from "node:perf_hooks";
import { digest, replayLog } from "@acucraft/core";
import { llmAgent, oracleProvider, protocolAgent, referenceAgent } from "@acucraft/agent";
import { evaluateEncounter, runEpisode, wilson, clusterBootstrap } from "@acucraft/bench";
import { ids, pack, scenario, summary, write } from "./lib.js";

const SEEDS = Number(process.env.SEEDS ?? 50);
const rows: any[] = [];
const replayChecks = { episodes: 0, digestMatch: 0, reportMatch: 0 };
const determinism = { pairs: 0, identical: 0 };
const ms: number[] = [];

for (const id of ids()) {
  const sc = scenario(id);
  for (let seed = 1; seed <= SEEDS; seed++) {
    const t0 = performance.now();
    const e = await runEpisode(sc, protocolAgent(), { seed });
    ms.push(performance.now() - t0);
    const d = digest(e.state);
    // replay from the log alone: the same state and the same report
    const rep = replayLog(sc, e.log, { strict: true });
    replayChecks.episodes++;
    if (digest(rep.state) === d && d === e.log.finalDigest) replayChecks.digestMatch++;
    if (JSON.stringify(evaluateEncounter(sc, rep.state)) === JSON.stringify(e.report)) replayChecks.reportMatch++;
    if (seed <= 10) {
      const again = await runEpisode(sc, protocolAgent(), { seed });
      determinism.pairs++;
      if (digest(again.state) === d && JSON.stringify(again.report) === JSON.stringify(e.report)) determinism.identical++;
    }
    rows.push({ agent: "protocol", scenario: id, family: sc.family.id, kind: sc.variant.kind, split: sc.family.split, seed, digest: d, stop: e.stopReason, steps: e.steps, ...summary(e.report) });
  }
  // the reference trajectory is open-loop: its outcome should not depend on the seed
  for (let seed = 1; seed <= 5; seed++) {
    const e = await runEpisode(sc, referenceAgent(sc), { seed });
    rows.push({ agent: "reference", scenario: id, family: sc.family.id, kind: sc.variant.kind, split: sc.family.split, seed, digest: digest(e.state), stop: e.stopReason, steps: e.steps, ...summary(e.report) });
  }
  // the language-model loop with the reference spoken as tool calls: does the tool layer change anything?
  const ref1 = rows.find((r) => r.agent === "reference" && r.scenario === id && r.seed === 1)!;
  const scripted = await runEpisode(sc, llmAgent({ skills: pack().skills, locate: true, provider: oracleProvider(sc.field.solution, { batch: 3 }) }), { seed: 1 });
  rows.push({ agent: "scripted-llm", scenario: id, family: sc.family.id, kind: sc.variant.kind, split: sc.family.split, seed: 1, digest: digest(scripted.state), sameAsReference: digest(scripted.state) === ref1.digest, stop: scripted.stopReason, steps: scripted.steps, usage: (scripted.log.meta as any)?.usage ?? null, ...summary(scripted.report) });
  console.log(`${id}: protocol ${rows.filter((r) => r.agent === "protocol" && r.scenario === id && r.status === "success").length}/${SEEDS} success`);
}

const prot = rows.filter((r) => r.agent === "protocol");
const byFamily = new Map<string, boolean[]>();
for (const r of prot) byFamily.set(r.family, [...(byFamily.get(r.family) ?? []), r.status === "success"]);
const errors = prot.flatMap((r) => r.points.filter((p: any) => p.errorCm !== null).map((p: any) => ({ scenario: r.scenario, seed: r.seed, target: p.target, errorCm: p.errorCm, tolCm: p.tolCm, within: p.within, entered: p.entered })));
const perScenario = ids().map((id) => {
  const rs = prot.filter((r) => r.scenario === id);
  return { scenario: id, success: rs.filter((r) => r.status === "success").length, n: rs.length, distinctOutcomes: new Set(rs.map((r) => `${r.status}|${r.pathway}|${r.criticalErrors.join(",")}`)).size, distinctDigests: new Set(rs.map((r) => r.digest)).size, criticalErrors: [...new Set(rs.flatMap((r) => r.criticalErrors))] };
});
const refRows = rows.filter((r) => r.agent === "reference");
const out = {
  seeds: SEEDS,
  protocol: { ...wilson(prot.filter((r) => r.status === "success").length, prot.length), clusterCi: clusterBootstrap(byFamily).ci, perScenario },
  reference: { episodes: refRows.length, success: refRows.filter((r) => r.status === "success").length, seedInvariantOutcome: ids().every((id) => new Set(refRows.filter((r) => r.scenario === id).map((r) => JSON.stringify([r.status, r.tracks, r.criticalErrors]))).size === 1) },
  scriptedLlm: { episodes: rows.filter((r) => r.agent === "scripted-llm").length, success: rows.filter((r) => r.agent === "scripted-llm" && r.status === "success").length, identicalToReference: rows.filter((r) => r.agent === "scripted-llm" && r.sameAsReference).length },
  localisation: { needles: errors.length, withinTolerance: errors.filter((e: any) => e.within).length, enteredIntended: errors.filter((e: any) => e.entered === e.target).length, errorsCm: errors.map((e: any) => e.errorCm), tolerancesCm: errors.map((e: any) => e.tolCm) },
  determinism,
  replay: replayChecks,
  timing: { episodes: ms.length, meanMs: ms.reduce((a, b) => a + b, 0) / ms.length, medianMs: [...ms].sort((a, b) => a - b)[Math.floor(ms.length / 2)] },
};
write("seeds.json", { ...out, rows: rows.map(({ points: _p, ...r }) => r), localisationErrors: errors });
console.log(JSON.stringify({ ...out, localisation: { ...out.localisation, errorsCm: undefined, tolerancesCm: undefined } }, null, 1));
