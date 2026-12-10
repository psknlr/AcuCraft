import { describe, expect, it } from "vitest";
import { motionEnvelope, motionRampSeconds, needlePlayback, oneWayStrokes, sampleNeedleMotion, type NeedleMotion } from "./manipulation.js";

const base: NeedleMotion = { technique: "lift-thrust", depthCm: 1.5, strokeMm: 3, rotationDeg: 0, rotationDirection: "alternating", frequencyHz: 1.5, durationSeconds: 4 };
const motions: NeedleMotion[] = [
  base,
  { ...base, technique: "lift" },
  { ...base, technique: "thrust" },
  { ...base, technique: "bu" },
  { ...base, technique: "xie", rotationDeg: 60 },
  { ...base, technique: "rotate", strokeMm: 0, rotationDeg: 180 },
  { ...base, technique: "twist", strokeMm: 0, rotationDeg: 90, rotationDirection: "clockwise" },
  { ...base, technique: "rotate", strokeMm: 0, rotationDeg: 45, rotationDirection: "counterclockwise", frequencyHz: 0.4, durationSeconds: 1 },
];
const times = (m: NeedleMotion, dt = 0.0005) => Array.from({ length: Math.floor(m.durationSeconds / dt) + 1 }, (_, i) => i * dt);

describe("the needle's physical manipulation", () => {
  it("starts and ends at rest at the working depth, and never leaves the envelope the engine checked", () => {
    for (const m of motions) {
      const { minDepthCm, maxDepthCm } = motionEnvelope(m);
      expect(sampleNeedleMotion(m, 0)).toMatchObject({ depthCm: m.depthCm, rotationRad: 0, active: false });
      expect(sampleNeedleMotion(m, m.durationSeconds).depthCm).toBe(m.depthCm);
      for (const t of times(m)) {
        const d = sampleNeedleMotion(m, t).depthCm;
        expect(d, `${m.technique} ${t}`).toBeGreaterThanOrEqual(minDepthCm - 1e-12);
        expect(d, `${m.technique} ${t}`).toBeLessThanOrEqual(maxDepthCm + 1e-12);
      }
    }
  });

  it("moves smoothly: no jump in position or velocity anywhere, including at the start and the end", () => {
    for (const m of motions) {
      const dt = 0.0005;
      const at = (t: number) => { const s = sampleNeedleMotion(m, t); return [s.depthCm, s.rotationRad] as const; };
      let [d0, r0] = at(0), v0 = [0, 0];
      for (const t of times(m, dt).slice(1)) {
        const [d, r] = at(t);
        const v = [(d - d0) / dt, (r - r0) / dt];
        // a bounded acceleration: the velocity changes by little from one half-millisecond to the next
        expect(Math.abs(v[0]! - v0[0]!), `${m.technique} depth ${t}`).toBeLessThan(0.05);
        expect(Math.abs(v[1]! - v0[1]!), `${m.technique} turn ${t}`).toBeLessThan(0.5);
        [d0, r0, v0] = [d, r, v];
      }
      // and it has come to rest when it ends
      expect(Math.abs(v0[0]!)).toBeLessThan(1e-3);
      expect(Math.abs(v0[1]!)).toBeLessThan(1e-2);
    }
  });

  it("reaches exactly the stroke and the turn on record at full amplitude", () => {
    const m = { ...base, durationSeconds: 10 };
    const depths = times(m).map((t) => sampleNeedleMotion(m, t).depthCm);
    expect(Math.max(...depths) - Math.min(...depths)).toBeCloseTo(0.3, 6);
    const r = { ...m, technique: "rotate" as const, strokeMm: 0, rotationDeg: 120 };
    const turns = times(r).map((t) => sampleNeedleMotion(r, t).rotationRad);
    expect(Math.max(...turns)).toBeCloseTo((120 * Math.PI) / 180, 6);
    expect(Math.min(...turns)).toBeCloseTo((-120 * Math.PI) / 180, 6);
    expect(motionRampSeconds(m)).toBeCloseTo(1 / 6, 12);
  });

  it("presses in quickly and lifts slowly for bu, the reverse for xie", () => {
    const inward = (technique: "bu" | "xie") => {
      const m = { ...base, technique, durationSeconds: 10 };
      // over whole cycles at full amplitude, the fraction of time spent going deeper
      const ts = times(m).filter((t) => t > 2 && t < 8);
      return ts.filter((t) => sampleNeedleMotion(m, t + 0.0005).depthCm > sampleNeedleMotion(m, t).depthCm).length / ts.length;
    };
    expect(inward("bu")).toBeCloseTo(1 / 3, 2);
    expect(inward("xie")).toBeCloseTo(2 / 3, 2);
  });

  it("makes a one-way turn as a ratchet: the pads roll the handle, then ease off and re-grip while it stays turned", () => {
    const m: NeedleMotion = { ...base, technique: "rotate", strokeMm: 0, rotationDeg: 90, rotationDirection: "clockwise", frequencyHz: 1, durationSeconds: 3 };
    const quarter = Math.PI / 2;
    expect(oneWayStrokes(m)).toEqual({ strokes: 3, strokeSeconds: 0.5 });
    expect(sampleNeedleMotion(m, 1).rotationRad).toBeCloseTo(-quarter, 12);
    expect(sampleNeedleMotion(m, 3).rotationRad).toBeCloseTo(-3 * quarter, 12);
    let last = 0;
    for (const t of times(m)) {
      const s = sampleNeedleMotion(m, t);
      // it only ever turns one way, and only while the pads are on the handle
      expect(s.rotationRad).toBeLessThanOrEqual(last + 1e-12);
      if (s.regrip > 0) expect(s.rotationRad).toBeCloseTo(last, 12);
      // the pads roll with the handle: never further than one stroke from where they took hold
      expect(Math.abs(s.rolledRad)).toBeLessThanOrEqual(quarter + 1e-12);
      last = s.rotationRad;
    }
    // during the return the pads are off the handle and back where they started by the next stroke
    expect(sampleNeedleMotion(m, 0.75).regrip).toBeCloseTo(1, 12);
    expect(sampleNeedleMotion(m, 1).rolledRad).toBeCloseTo(0, 12);
    // a duration shorter than a stroke still makes one, over the whole of it
    const short = { ...m, frequencyHz: 0.2, durationSeconds: 1 };
    expect(oneWayStrokes(short)).toEqual({ strokes: 1, strokeSeconds: 1 });
    expect(sampleNeedleMotion(short, 1).rotationRad).toBeCloseTo(-quarter, 12);
  });

  it("plays a long manipulation at its true rate, cutting whole cycles out of its steady middle without a seam", () => {
    const m = { ...base, technique: "bu" as const, rotationDeg: 30, durationSeconds: 60 };
    const playback = needlePlayback(m, 6);
    expect(playback.skippedCycles).toBe(81);
    expect(playback.playedSeconds).toBeCloseTo(6, 9);
    expect(playback.at(0)).toBe(0);
    expect(playback.at(playback.playedSeconds)).toBeCloseTo(60, 9);
    const before = sampleNeedleMotion(m, playback.at(playback.cutAtSeconds - 1e-9));
    const after = sampleNeedleMotion(m, playback.at(playback.cutAtSeconds));
    expect(after.depthCm).toBeCloseTo(before.depthCm, 6);
    expect(after.rotationRad).toBeCloseTo(before.rotationRad, 6);
    expect(after.envelope).toBe(1);
    // a manipulation that fits is shown whole
    expect(needlePlayback({ frequencyHz: 1, durationSeconds: 5 }, 6)).toMatchObject({ skippedCycles: 0, playedSeconds: 5 });
  });
});
