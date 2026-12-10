import type { Action, NeedleTechnique } from "../schema/actions.js";

/**
 * The physical description of one `adjust_needle` manipulation, shared by the engine (which checks the whole axial
 * excursion against the needle's path and advances the clinical clock by its duration) and the 3D view (which draws
 * exactly this motion). Millimetres, degrees, hertz and seconds; depths in centimetres along the shaft.
 */
export interface NeedleMotion {
  technique: NeedleTechnique;
  /** The depth the needle is worked about, and returns to. */
  depthCm: number;
  /** Total peak-to-peak axial travel, in millimetres (0: no axial component). */
  strokeMm: number;
  /** Peak twist either way for alternating turns, or the turn of each stroke for one-way turns (0: no rotation). */
  rotationDeg: number;
  rotationDirection: "alternating" | "clockwise" | "counterclockwise";
  frequencyHz: number;
  durationSeconds: number;
}

/** Techniques that move the needle along its shaft. */
export const AXIAL_TECHNIQUES: readonly NeedleTechnique[] = ["lift-thrust", "lift", "thrust", "bu", "xie"];
/** Techniques that turn the needle about its shaft. Bu and xie may also turn it when a rotation is given. */
export const ROTATIONAL_TECHNIQUES: readonly NeedleTechnique[] = ["rotate", "twist", "bu", "xie"];

export const NEEDLE_MOTION_DEFAULTS = { strokeMm: 2, rotationDeg: 90, frequencyHz: 1, durationSeconds: 30 } as const;

/**
 * The manipulation an action asks for, with the simulator's defaults filled in. Bounds and defaults are simulation
 * input limits, never patient-specific clinical recommendations. Bu and xie are axial unless a rotation is given.
 */
export function needleMotion(action: Pick<Extract<Action, { type: "adjust_needle" }>, "technique" | "strokeMm" | "rotationDeg" | "rotationDirection" | "frequencyHz" | "durationSeconds">, depthCm: number): NeedleMotion {
  const technique = action.technique ?? "none";
  const axial = AXIAL_TECHNIQUES.includes(technique);
  const rotational = technique === "rotate" || technique === "twist";
  const rotationDeg = rotational ? (action.rotationDeg ?? NEEDLE_MOTION_DEFAULTS.rotationDeg) : ROTATIONAL_TECHNIQUES.includes(technique) ? (action.rotationDeg ?? 0) : 0;
  return {
    technique, depthCm,
    strokeMm: axial ? (action.strokeMm ?? NEEDLE_MOTION_DEFAULTS.strokeMm) : 0,
    rotationDeg,
    rotationDirection: action.rotationDirection ?? "alternating",
    frequencyHz: action.frequencyHz ?? NEEDLE_MOTION_DEFAULTS.frequencyHz,
    durationSeconds: action.durationSeconds ?? NEEDLE_MOTION_DEFAULTS.durationSeconds,
  };
}

/**
 * The depths the tip passes through. A lift goes out and back (never deeper), a thrust in and back (never
 * shallower); lift-thrust, bu and xie travel half the stroke either side of the working depth.
 */
export function motionEnvelope(motion: NeedleMotion): { minDepthCm: number; maxDepthCm: number } {
  const stroke = motion.strokeMm / 10;
  if (stroke <= 0) return { minDepthCm: motion.depthCm, maxDepthCm: motion.depthCm };
  if (motion.technique === "lift") return { minDepthCm: motion.depthCm - stroke, maxDepthCm: motion.depthCm };
  if (motion.technique === "thrust") return { minDepthCm: motion.depthCm, maxDepthCm: motion.depthCm + stroke };
  return { minDepthCm: motion.depthCm - stroke / 2, maxDepthCm: motion.depthCm + stroke / 2 };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Quintic smoothstep: zero velocity and zero acceleration at both ends. */
const smooth = (x: number) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };

/**
 * How long the hand takes to bring the motion up to full amplitude, and back to rest: a quarter of a cycle, or a
 * quarter of the whole manipulation if that is shorter. Inside it the amplitude follows a quintic ramp, so the
 * needle starts and stops with no jump in position, velocity or acceleration.
 */
export function motionRampSeconds(motion: Pick<NeedleMotion, "frequencyHz" | "durationSeconds">): number {
  const f = Math.max(1e-6, motion.frequencyHz), T = Math.max(0, motion.durationSeconds);
  return Math.min(1 / (4 * f), T / 4);
}

/** Fraction of a cycle spent moving inwards: bu presses in quickly and lifts slowly, xie the reverse. */
export function inwardFraction(technique: NeedleTechnique): number {
  return technique === "bu" ? 1 / 3 : technique === "xie" ? 2 / 3 : 1 / 2;
}

/**
 * A cycle's wave in [-1, 1], +1 deepest, starting at the middle on the way in. The inward quarters (and the outward
 * half) are re-timed to take `inward` (and 1 − `inward`) of the cycle; the wave's velocity is zero where the
 * timing changes, so the re-timed motion is still smooth.
 */
function wave(phase: number, inward: number): number {
  const p = phase - Math.floor(phase);
  const a = clamp01(inward);
  let warped: number;
  if (p < a / 2) warped = (p / a) * 0.5;
  else if (p < 1 - a / 2) warped = 0.25 + ((p - a / 2) / (1 - a)) * 0.5;
  else warped = 0.75 + ((p - (1 - a / 2)) / a) * 0.5;
  return Math.sin(2 * Math.PI * warped);
}

export interface NeedleMotionState {
  /** Depth of the tip along the shaft, in centimetres. Always inside `motionEnvelope`. */
  depthCm: number;
  /** Turn about the outward shaft axis, right-handed: clockwise seen from the handle is negative. */
  rotationRad: number;
  /**
   * How far the pinch has rolled the handle since it last took hold (rad, same sign as `rotationRad`): the finger
   * pads, rolling without slipping, have each moved the handle's radius times this, the thumb one way and the index
   * the other. For an alternating turn it is the turn itself; for a one-way turn it grows during each stroke and
   * returns while the pads are off the handle.
   */
  rolledRad: number;
  /** How far the pads have eased off the handle to re-grip (0: holding, 1: the middle of a one-way turn's return). */
  regrip: number;
  /** Amplitude envelope in [0, 1]: 0 at rest at the start and the end. */
  envelope: number;
  /** Phase within the current cycle, [0, 1). */
  phase: number;
  active: boolean;
}

/**
 * A one-way turn is a ratchet, as fingers make it: in the first half of each cycle the pinch rolls the handle by
 * `rotationDeg` (from rest to rest); in the second the pads ease off and roll back, and the needle stays where it was
 * turned. Only strokes that finish within the duration are made, and always at least one.
 */
export function oneWayStrokes(motion: Pick<NeedleMotion, "frequencyHz" | "durationSeconds">): { strokes: number; strokeSeconds: number } {
  const T = Number.isFinite(motion.durationSeconds) ? Math.max(0, motion.durationSeconds) : 0;
  const f = Number.isFinite(motion.frequencyHz) ? Math.max(1e-6, motion.frequencyHz) : 1;
  if (T <= 0) return { strokes: 0, strokeSeconds: 0 };
  return { strokes: Math.max(1, Math.floor(T * f + 0.5 + 1e-9)), strokeSeconds: Math.min(1 / (2 * f), T) };
}

/**
 * The needle's state `seconds` after the manipulation began: the one motion both the engine's record and the 3D
 * view describe. The needle starts at rest at the working depth and ends at rest there; in between it oscillates at
 * the recorded frequency with exactly the recorded amplitude. An alternating turn returns to where it began; a
 * one-way turn (`oneWayStrokes`) turns `rotationDeg` per stroke and keeps the angle it reached.
 */
export function sampleNeedleMotion(motion: NeedleMotion, seconds: number): NeedleMotionState {
  const T = Number.isFinite(motion.durationSeconds) ? Math.max(0, motion.durationSeconds) : 0;
  const f = Number.isFinite(motion.frequencyHz) ? Math.max(1e-6, motion.frequencyHz) : 1;
  const t = Number.isNaN(seconds) ? 0 : Math.min(T, Math.max(0, seconds));
  const tau = motionRampSeconds({ frequencyHz: f, durationSeconds: T });
  const rad = (motion.rotationDeg * Math.PI) / 180;
  const oneWay = motion.rotationDirection !== "alternating" && rad !== 0;
  const sign = motion.rotationDirection === "clockwise" ? -1 : 1;
  const { strokes, strokeSeconds } = oneWayStrokes({ frequencyHz: f, durationSeconds: T });
  // the ratchet: whole strokes made so far, the one in progress, and where the pads are
  const ratchet = (at: number) => {
    if (!oneWay || strokes === 0) return { turned: 0, rolled: 0, regrip: 0 };
    const k = Math.min(strokes, Math.floor(at * f + 1e-9));
    const into = at - k / f;
    // after the last stroke the pads stay where it left them, holding, until the hand lets go
    if (k >= strokes) return { turned: sign * rad * strokes, rolled: sign * rad, regrip: 0 };
    if (into <= strokeSeconds) {
      const s = smooth(into / strokeSeconds);
      return { turned: sign * rad * (k + s), rolled: sign * rad * s, regrip: 0 };
    }
    const back = 1 / f - strokeSeconds;
    const v = back > 0 ? clamp01((into - strokeSeconds) / back) : 1;
    if (k === strokes - 1) return { turned: sign * rad * strokes, rolled: sign * rad, regrip: 0 };
    return { turned: sign * rad * (k + 1), rolled: sign * rad * (1 - smooth(v)), regrip: Math.sin(Math.PI * v) };
  };
  if (T <= 0 || seconds <= 0 || Number.isNaN(seconds)) return { depthCm: motion.depthCm, rotationRad: 0, rolledRad: 0, regrip: 0, envelope: 0, phase: 0, active: false };
  if (seconds >= T) {
    const end = ratchet(T);
    return { depthCm: motion.depthCm, rotationRad: end.turned, rolledRad: end.rolled, regrip: 0, envelope: 0, phase: 0, active: false };
  }
  const envelope = tau > 0 ? smooth(t / tau) * smooth((T - t) / tau) : 1;
  const phase = (t * f) % 1;
  const stroke = motion.strokeMm / 10;
  let depth = motion.depthCm;
  if (stroke > 0) {
    if (motion.technique === "lift") depth -= stroke * envelope * (1 - Math.cos(2 * Math.PI * phase)) / 2;
    else if (motion.technique === "thrust") depth += stroke * envelope * (1 - Math.cos(2 * Math.PI * phase)) / 2;
    else depth += (stroke / 2) * envelope * wave(phase, inwardFraction(motion.technique));
  }
  if (oneWay) {
    const r = ratchet(t);
    return { depthCm: depth, rotationRad: r.turned, rolledRad: r.rolled, regrip: r.regrip, envelope, phase, active: true };
  }
  const rotation = rad * envelope * wave(phase, inwardFraction(motion.technique));
  return { depthCm: depth, rotationRad: rotation, rolledRad: rotation, regrip: 0, envelope, phase, active: true };
}

/**
 * What the 3D view plays of a manipulation. A long manipulation is shown at its true rate and amplitude, with whole
 * cycles from its steady middle left out: the motion is periodic there, so the cut is seamless, and every frame shown
 * is the needle as it was at that moment. `playedSeconds` maps the playback clock to the manipulation's own clock.
 */
export interface NeedlePlayback {
  /** Length of the playback, in seconds. */
  playedSeconds: number;
  /** Cycles left out of the middle (0: the whole manipulation is shown). */
  skippedCycles: number;
  /** Playback time at which the cut is made. */
  cutAtSeconds: number;
  /** The manipulation's time at playback time `played`. */
  at(played: number): number;
}

export function needlePlayback(motion: Pick<NeedleMotion, "frequencyHz" | "durationSeconds">, windowSeconds = 6): NeedlePlayback {
  const T = Math.max(0, motion.durationSeconds), f = Math.max(1e-6, motion.frequencyHz);
  const tau = motionRampSeconds(motion);
  const wanted = Math.max(0, Math.ceil((T - Math.max(0, windowSeconds)) * f - 1e-9));
  // the cut must lie where the amplitude is full on both sides of it
  const skipped = Math.max(0, Math.min(wanted, Math.floor((T - 2 * tau) * f + 1e-9)));
  const gap = skipped / f;
  const played = T - gap;
  const cut = skipped > 0 ? Math.max(tau, played / 2) : played;
  return { playedSeconds: played, skippedCycles: skipped, cutAtSeconds: cut, at: (p: number) => (p < cut ? p : p + gap) };
}
