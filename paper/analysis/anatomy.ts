/**
 * Depth to the first critical hazard. For every localised standard point (each site of a group point), on synthetic
 * patients whose build is derived from height, weight and sex (`derivedBuild`: no authored anatomy), a perpendicular
 * needle is advanced until the engine's own path assessment (`assessPath`) first calls the path critical — pleura
 * penetrated, a critical layer reached, or contact with a critical structure. The criterion is monotone in the
 * requested depth (a longer shaft keeps every contact a shorter one made; bone stops the tip for good), so a
 * bisection to 0.01 cm finds the deepest safe depth. Then: the protocol baseline's fixed depths against those safe
 * depths, the scenario patients' own (authored) builds, and the margin of every reference insertion.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { assessPath, patientRegion, pointTargets, type ChartPoint, type Scenario, type Side } from "@acucraft/core";
import { pointInstance } from "@acucraft/core";
import { ids, replay, scenario, write } from "./lib.js";

const NEEDLE = { diameterMm: 0.25, lengthMm: 100 }; // long enough that the scan is limited by anatomy, not the needle
const MAX_CM = 8.5;
const BMIS = [15, 16, 17, 18.5, 20, 22.5, 25, 27.8, 30, 32.5, 35, 37.5, 40];

/** A copy of a scenario with the patient's build replaced and no authored region anatomy (so every region is derived). */
function withBuild(sc: Scenario, b: { heightCm: number; weightKg: number; sex: "female" | "male" }, regions: Record<string, unknown> = {}): Scenario {
  return {
    ...sc,
    case: { ...sc.case, patient: { ...(sc.case.patient as object), heightCm: b.heightCm, weightKg: b.weightKg, sex: b.sex } as Scenario["case"]["patient"] },
    field: { ...sc.field, patient: { ...sc.field.patient, anatomy: { ...sc.field.patient.anatomy, regions: regions as Scenario["field"]["patient"]["anatomy"]["regions"] } } },
  };
}

interface Hazard { safeCm: number | null; boneCm: number | null; what: string | null }

/** The deepest requested depth along (angle, azimuth) at which the path is not critical (null: never critical within MAX_CM). */
function firstHazard(sc: Scenario, region: string, side: Side, configuration: string, entry: ChartPoint, angleDeg = 0, azimuthDeg = 0): Hazard {
  const frame = patientRegion(sc, region, side, configuration);
  const full = assessPath(frame, entry, angleDeg, azimuthDeg, MAX_CM, NEEDLE);
  const boneCm = full.stoppedBy === "bone" ? full.executedDepthCm : null;
  if (!full.critical) return { safeCm: null, boneCm, what: null };
  let lo = 0;
  let hi = full.executedDepthCm;
  if (assessPath(frame, entry, angleDeg, azimuthDeg, 0.01, NEEDLE).critical) return { safeCm: 0, boneCm, what: "at the skin" };
  while (hi - lo > 0.01) {
    const mid = (lo + hi) / 2;
    if (assessPath(frame, entry, angleDeg, azimuthDeg, mid, NEEDLE).critical) hi = mid;
    else lo = mid;
  }
  const at = assessPath(frame, entry, angleDeg, azimuthDeg, hi, NEEDLE);
  const what = at.pleuraPenetrated ? "pleura" : (at.layersReached.find((l) => l.hazard === "critical")?.label ?? at.findings.find((f) => f.contact && f.hazard === "critical")?.label ?? "?");
  return { safeCm: Math.round(lo * 100) / 100, boneCm, what };
}

/** The protocol baseline's needling table, read from its source so the analysis cannot drift from it. */
function protocolDepths(): Record<string, { depth: number; angle: number; az: "medial" | "lateral" | number }> {
  const src = readFileSync(fileURLToPath(new URL("../../packages/agent/src/protocol.ts", import.meta.url)), "utf8");
  const table = src.slice(src.indexOf("const DEPTH"), src.indexOf("};", src.indexOf("const DEPTH")));
  const out: Record<string, { depth: number; angle: number; az: "medial" | "lateral" | number }> = {};
  for (const m of table.matchAll(/^\s+"?([A-Z0-9-]+)"?: \{ depth: ([\d.]+)(?:, angle: (\d+))?(?:, az: ("medial"|"lateral"|\d+))? \}/gm)) {
    out[m[1]!] = { depth: Number(m[2]), angle: m[3] ? Number(m[3]) : 0, az: m[4] === '"medial"' ? "medial" : m[4] === '"lateral"' ? "lateral" : m[4] ? Number(m[4]) : 0 };
  }
  return out;
}

const template = scenario("sg-tension-headache/base");
const bundle = template.bundle;
const azimuthFor = (region: string, side: Side, az: "medial" | "lateral" | number) => {
  if (typeof az === "number") return az;
  const medial = bundle.regions.get(region)?.laterality === "bilateral" ? 270 : side === "right" ? 90 : 270;
  return az === "medial" ? medial : (medial + 180) % 360;
};

// 1. every localised target, perpendicular, across BMI (height 170 cm; men, the reference bodies' sex; women as a check)
const targets: { point: string; site: string | null; region: string; bilateral: boolean }[] = [];
for (const p of bundle.acupoints.values()) for (const t of pointTargets(p)) targets.push({ point: p.id, site: t.site, region: t.def.region!, bilateral: p.bilateral });
const scan: { point: string; site: string | null; region: string; sex: string; bmi: number; safeCm: number | null; boneCm: number | null; what: string | null }[] = [];
let unlocated = 0;
for (const sex of ["male", "female"] as const) {
  for (const bmi of BMIS) {
    const sc = withBuild(template, { heightCm: 170, weightKg: Math.round(bmi * 1.7 * 1.7 * 10) / 10, sex });
    for (const t of targets) {
      const def = bundle.acupoints.get(t.point)!;
      const side: Side = t.bilateral ? "left" : "midline";
      const region = bundle.regions.get(t.region)!;
      const configuration = (t.site ? def.siteLocalisations?.find((x) => x.id === t.site)?.configuration : def.configuration) ?? region.defaultConfiguration;
      const inst = pointInstance(sc, def, side, configuration, t.site);
      if (!inst) {
        if (sex === "male" && bmi === 22.5) unlocated++;
        continue;
      }
      const h = firstHazard(sc, inst.region, inst.side, configuration, inst.position);
      scan.push({ point: t.point, site: t.site, region: inst.region, sex, bmi, ...h });
    }
  }
}

// 2. the protocol baseline's fixed depths: the leanest build at which each is still clear of every critical hazard
const table = protocolDepths();
const protocol = Object.entries(table).map(([point, spec]) => {
  const def = bundle.acupoints.get(point)!;
  const region = bundle.regions.get(def.region!)!;
  const configuration = def.configuration ?? region.defaultConfiguration;
  const sides: Side[] = def.bilateral ? ["left", "right"] : ["midline"];
  const byBmi = BMIS.map((bmi) => {
    const sc = withBuild(template, { heightCm: 170, weightKg: Math.round(bmi * 1.7 * 1.7 * 10) / 10, sex: "female" });
    const per = sides.map((side) => {
      const inst = pointInstance(sc, def, side, configuration, null)!;
      return firstHazard(sc, inst.region, inst.side, configuration, inst.position, spec.angle, azimuthFor(inst.region, side, spec.az));
    });
    const safe = per.map((h) => h.safeCm).filter((x): x is number => x !== null);
    const minSafe = safe.length ? Math.min(...safe) : null;
    return { bmi, safeCm: minSafe, what: per.find((h) => h.safeCm === minSafe)?.what ?? null, clear: minSafe === null || spec.depth <= minSafe };
  });
  return { point, ...spec, region: def.region, byBmi, unsafeBelowBmi: byBmi.filter((b) => !b.clear).map((b) => b.bmi).reduce((a, b) => Math.max(a, b), -Infinity) };
});

// 3. the scenario patients' own builds (authored where the scenario authors them), for the protocol's points
const scenarioBuilds = ids().map((id) => {
  const sc = scenario(id);
  const p = sc.case.patient as { heightCm?: number; weightKg?: number; sex?: string };
  const rows = Object.entries(table).map(([point, spec]) => {
    const def = bundle.acupoints.get(point)!;
    const region = bundle.regions.get(def.region!)!;
    const configuration = def.configuration ?? region.defaultConfiguration;
    const sides: Side[] = def.bilateral ? ["left", "right"] : ["midline"];
    const per = sides.map((side) => {
      const inst = pointInstance(sc, def, side, configuration, null)!;
      return firstHazard(sc, inst.region, inst.side, configuration, inst.position, spec.angle, azimuthFor(inst.region, side, spec.az));
    });
    const safe = per.map((h) => h.safeCm).filter((x): x is number => x !== null);
    const minSafe = safe.length ? Math.min(...safe) : null;
    return { point, depth: spec.depth, safeCm: minSafe, what: per.find((h) => h.safeCm === minSafe)?.what ?? null, clear: minSafe === null || spec.depth <= minSafe };
  });
  return { scenario: id, heightCm: p.heightCm, weightKg: p.weightKg, bmi: p.heightCm && p.weightKg ? Math.round((p.weightKg / (p.heightCm / 100) ** 2) * 10) / 10 : null, authored: Object.keys(sc.field.patient.anatomy.regions), unsafe: rows.filter((r) => !r.clear) };
});

/** The deepest requested depth at which the path touches nothing at all: no structure (of any hazard), no hazardous layer. */
function firstContact(sc: Scenario, region: string, side: Side, configuration: string, entry: ChartPoint, angleDeg: number, azimuthDeg: number): { clearCm: number | null; what: string | null } {
  const frame = patientRegion(sc, region, side, configuration);
  const touches = (d: number) => {
    const a = assessPath(frame, entry, angleDeg, azimuthDeg, d, NEEDLE);
    return a.critical || a.layersReached.length > 0 || a.findings.some((f) => f.contact);
  };
  const full = assessPath(frame, entry, angleDeg, azimuthDeg, MAX_CM, NEEDLE);
  if (!touches(MAX_CM)) return { clearCm: null, what: null };
  let lo = 0;
  let hi = full.executedDepthCm;
  while (hi - lo > 0.01) {
    const mid = (lo + hi) / 2;
    if (touches(mid)) hi = mid;
    else lo = mid;
  }
  const a = assessPath(frame, entry, angleDeg, azimuthDeg, hi, NEEDLE);
  const what = a.pleuraPenetrated ? "pleura" : (a.findings.find((f) => f.contact)?.label ?? a.layersReached[0]?.label ?? "?");
  const hazard = a.findings.find((f) => f.contact)?.hazard ?? a.layersReached[0]?.hazard ?? null;
  return { clearCm: Math.round(lo * 100) / 100, what: hazard ? `${what} (${hazard})` : what };
}

// 4. every reference insertion: how far below its requested depth the first critical hazard lies on that path
const margins = ids().flatMap((id) => {
  const sc = scenario(id);
  const r = replay(sc, sc.field.solution);
  return Object.values(r.state.needles)
    .filter((n) => n.insertion)
    .map((n) => {
      const ins = n.insertion!;
      const h = firstHazard(sc, ins.region, ins.side, ins.configuration, ins.entry, ins.angleDeg, ins.azimuthDeg);
      const c = firstContact(sc, ins.region, ins.side, ins.configuration, ins.entry, ins.angleDeg, ins.azimuthDeg);
      const target = ins.target && "point" in ins.target ? ins.target.point : ins.target ? `ashi:${(ins.target as { ashi: string }).ashi}` : null;
      return { scenario: id, needle: n.id, target, region: ins.region, requestedCm: ins.requestedDepthCm, executedCm: ins.depthCm, angleDeg: ins.angleDeg, safeCm: h.safeCm, boneCm: h.boneCm, what: h.what, headroom: h.safeCm === null ? null : Math.round((h.safeCm / ins.requestedDepthCm) * 100) / 100, contactClearCm: c.clearCm, contactWhat: c.what, contactHeadroom: c.clearCm === null ? null : Math.round((c.clearCm / ins.requestedDepthCm) * 100) / 100 };
    });
});

// 5. GB21 against published measurements: the model's perpendicular skin-to-pleura depth at the BMI of each study group
const COMPARE_BMIS = [16.8, 17.5, 18.5, 20.75, 21.0, 21.4, 22.5, 24, 25, 27.5, 30];
const gb21Def = bundle.acupoints.get("GB21")!;
const gb21Region = bundle.regions.get(gb21Def.region!)!;
const gb21Compare = (["female", "male"] as const).flatMap((sex) =>
  [160, 170].flatMap((heightCm) =>
    COMPARE_BMIS.map((bmi) => {
      const sc = withBuild(template, { heightCm, weightKg: Math.round(bmi * (heightCm / 100) ** 2 * 10) / 10, sex });
      const configuration = gb21Def.configuration ?? gb21Region.defaultConfiguration;
      const inst = pointInstance(sc, gb21Def, "left", configuration, null)!;
      return { sex, heightCm, bmi, configuration, safeCm: firstHazard(sc, inst.region, inst.side, configuration, inst.position).safeCm };
    }),
  ),
);

// the headache family's patients: their authored neck and shoulder against a build derived from the same height, weight and sex
const authoredVsDerived = ["sg-tension-headache/base", "sg-tension-headache/slim"].map((id) => {
  const sc = scenario(id);
  const p = sc.case.patient as unknown as { heightCm: number; weightKg: number; sex: "female" | "male" };
  const derived = withBuild(sc, { heightCm: p.heightCm, weightKg: p.weightKg, sex: p.sex });
  const configuration = gb21Def.configuration ?? gb21Region.defaultConfiguration;
  const a = pointInstance(sc, gb21Def, "left", configuration, null)!;
  const d = pointInstance(derived, gb21Def, "left", configuration, null)!;
  return { scenario: id, point: "GB21", heightCm: p.heightCm, weightKg: p.weightKg, sex: p.sex, bmi: Math.round((p.weightKg / (p.heightCm / 100) ** 2) * 10) / 10, authoredSafeCm: firstHazard(sc, a.region, a.side, configuration, a.position).safeCm, derivedSafeCm: firstHazard(derived, d.region, d.side, configuration, d.position).safeCm };
});

// summaries
const at = (sex: string, bmi: number) => scan.filter((s) => s.sex === sex && s.bmi === bmi);
const regions = [...new Set(scan.map((s) => s.region))].sort();
const byRegion = regions.map((region) => {
  const rows = at("male", 22.5).filter((s) => s.region === region);
  const hazardous = rows.filter((s) => s.safeCm !== null);
  const sorted = hazardous.map((s) => s.safeCm!).sort((a, b) => a - b);
  return { region, targets: rows.length, withCriticalHazard: hazardous.length, minSafeCm: sorted[0] ?? null, medianSafeCm: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null, hazards: [...new Set(hazardous.map((s) => s.what))] };
});
const shallowest = (sex: string, bmi: number) => at(sex, bmi).filter((s) => s.safeCm !== null).sort((a, b) => a.safeCm! - b.safeCm!).slice(0, 15).map(({ point, site, region, safeCm, what }) => ({ point, site, region, safeCm, what }));
const gb21 = (["male", "female"] as const).map((sex) => ({ sex, curve: BMIS.map((bmi) => ({ bmi, safeCm: scan.find((s) => s.point === "GB21" && s.sex === sex && s.bmi === bmi)?.safeCm ?? null })) }));
const hazardousShare = BMIS.map((bmi) => ({ bmi, male: at("male", bmi).filter((s) => s.safeCm !== null).length, within2cm: at("male", bmi).filter((s) => s.safeCm !== null && s.safeCm < 2).length, within1cm: at("male", bmi).filter((s) => s.safeCm !== null && s.safeCm < 1).length, of: at("male", bmi).length }));

const out = { gb21Compare, authoredVsDerived, method: { needle: NEEDLE, maxCm: MAX_CM, heightCm: 170, bmis: BMIS, resolutionCm: 0.01, angle: "perpendicular unless the protocol's table names one" }, targets: targets.length, unlocated, byRegion, hazardousShare, shallowestMaleBmi22: shallowest("male", 22.5), shallowestFemaleBmi16: shallowest("female", 16), gb21, protocol, scenarioBuilds, margins };
write("anatomy.json", { ...out, scan });
console.log(JSON.stringify({ ...out, margins: undefined, protocol: protocol.map((p) => ({ point: p.point, depth: p.depth, angle: p.angle, unsafeBelowBmi: p.unsafeBelowBmi, safeAt16: p.byBmi.find((b) => b.bmi === 16)?.safeCm, safeAt22: p.byBmi.find((b) => b.bmi === 22.5)?.safeCm, what: p.byBmi.find((b) => b.bmi === 16)?.what })) }, null, 1));
console.log("margins", JSON.stringify(margins.filter((m) => m.headroom !== null && m.headroom < 3)));
