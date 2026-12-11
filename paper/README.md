# AcuCraft: evaluation study

This directory holds the analyses behind the manuscript *AcuCraft: an embodied, evidence-linked simulation environment
for evaluating complete acupuncture encounters by learners and AI agents* (`manuscript.md`; its figures are in
`figures/`). It adds nothing else to the analysed commit (AcuCraft 0.3.0, `630fdb4`, built on ClinicalCraft `b48995a`).

| Path | What it is |
|---|---|
| `analysis/lib.ts` | Shared helpers: loading the content pack, replaying a trajectory, writing results |
| `analysis/inventory.ts` | Counts of the content, the interface and the scenarios (manuscript tables 1 and 2, appendix table S1) |
| `analysis/seeds.ts` | Determinism, replay and the protocol agent over seeds 1–50 (appendix table S7) |
| `analysis/mutations.ts` | Fault injection: 26 operators applied to the reference trajectories, and neutral controls (table 4, figure 2, appendix table S2) |
| `analysis/transfer.ts` | Each reference trajectory replayed in every variant of its family (appendix table S3) |
| `analysis/policies.ts` | Four scenario-blind degenerate policies (with the benchmark runs, table 3) |
| `analysis/anatomy.ts` | Depths to critical structures on synthetic builds from BMI 15 to 40 kg/m² (figure 3, appendix table S4) |
| `results/*.json` | The output of each script, under the script's name |
| `results/bench/<agent>/` | `report.md` and `suite-result.json` of the benchmark for the reference, protocol and scripted-llm agents |

## Reproduce

With Node.js 22 and git:

```bash
git clone https://github.com/psknlr/AcuCraft.git
cd AcuCraft
git checkout claude/great-faraday-0x4w40
npm install
npm run bootstrap
npx vitest run
for a in reference protocol scripted-llm; do npx tsx packages/cli/src/bin.ts bench --agent $a --out paper/results/bench/$a; done
for s in inventory seeds mutations transfer policies anatomy; do npx tsx --tsconfig tsconfig.json paper/analysis/$s.ts; done
```

`npm run bootstrap` fetches ClinicalCraft at the commit pinned in `tools/clinicalcraft.rev`. No script calls a language
model or needs an API key: the `scripted-llm` agent sends the reference trajectory as tool calls through the
language-model agent's loop, offline.
