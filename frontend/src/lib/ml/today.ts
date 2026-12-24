import type { PredictionPoint } from "@/lib/api/types";

/** Date du repère « Aujourd'hui » : dernier jour observé, juste avant la prévision. */
export function lastObservedDate(points: PredictionPoint[]): string | undefined {
  return points.filter((point) => point.actual != null).at(-1)?.date;
}
