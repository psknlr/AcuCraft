import { settle } from "./choreography.js";

/**
 * Presentation only. The hand solves its joints against the rendered handle, never the other way round.
 * A periodic sin(angle) reverses the wrist while the needle is still turning past 90 degrees.
 * Instead take up a small, monotone amount of forearm rotation, then let the pads walk the handle.
 */
export function wristTurn(angle = 0): number {
  return Number.isFinite(angle) ? 0.048 * Math.tanh(angle / 1.25) : 0;
}

/** A short change of wrist bearing during travel. Fixed contact endpoints, no per-frame integration.
 * Explicit operator elevations and the narrow tripod workspace take precedence over automatic follow. */
export function travelElevation(base: number, travel: number, withdrawing: boolean): number {
  const t = Math.min(1, Math.max(0, travel));
  // Normalised speed of the minimum-jerk reach. The wrist trails the distal pads in either direction.
  const speed = 16 * t * t * (1 - t) * (1 - t);
  return base + (withdrawing ? -1 : 1) * 1.15 * speed;
}

/** Unitless relief cues, computed from the instantaneous signed tip-to-surface distance in metres.
 * The compressive lobe yields over a short travel. On extraction the rim lifts, then relaxes to zero.
 * No stored spring state: pause, skipped frames and scrubbing all sample the same surface. */
export function entryRelief(depth: number, withdrawing: boolean, axialTravel: number): number {
  if (!Number.isFinite(depth) || depth <= 0) return 0;
  const engaged = settle(depth / 0.00065);
  const transient = 1 - settle((depth - 0.00065) / 0.0024);
  const drag = 0.23 * Math.tanh(axialTravel / 0.0012);
  return engaged * (0.14 + transient * (withdrawing ? -0.78 : 0.86) - drag);
}
