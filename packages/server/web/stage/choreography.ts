/** Presentation time only. Engine actions have already executed; this clock never authorizes treatment. */
export type ProcedureKind = "insert" | "remove" | "adjust" | "work";

const clamp = (t: number) => Math.max(0, Math.min(1, t));
/** Quintic ease: no jump in position, velocity or acceleration at either end. */
export const settle = (t: number) => { const x = clamp(t); return x * x * x * (x * (x * 6 - 15) + 10); };

export function sampleProcedure(kind: ProcedureKind, elapsedMs: number, workMs = 1800, operationMs?: number): {
  reach: number; grip: number; operation: number; operating: boolean; complete: boolean; durationMs: number; operationStartMs: number;
} {
  const approach = 850, grasp = 220, release = 200, retreat = 650;
  const duration = operationMs !== undefined && Number.isFinite(operationMs) ? Math.max(1, operationMs) : kind === "insert" ? 1100 : kind === "remove" ? 850 : kind === "adjust" ? 900 : workMs;
  const begin = approach + grasp, end = begin + duration;
  const durationMs = end + release + retreat;
  const t = Math.max(0, elapsedMs);
  return {
    reach: t < approach ? settle(t / approach) : 1 - settle((t - end - release) / retreat),
    grip: t < begin ? settle((t - approach) / grasp) : 1 - settle((t - end) / release),
    operation: settle((t - begin) / duration),
    operating: t >= begin && t < end,
    complete: t >= durationMs,
    durationMs,
    operationStartMs: begin,
  };
}

/**
 * How long the pinch takes to move a held needle `metres` along its shaft (ms): a quarter of a second to take up the
 * tissue's grip, then a centimetre a second, the pace of a careful withdrawal or advance.
 */
export function depthChangeMs(metres: number): number {
  const d = Math.abs(Number.isFinite(metres) ? metres : 0);
  return d < 1e-6 ? 0 : 250 + d * 100_000;
}
