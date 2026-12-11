import { normalizeWeeklyTimeWindows as normalize } from "./internal/model";
import type { WeeklyTimeWindow } from "./types.js";

export {
  WeeklyTimeScheduler,
  type WeeklyTimeSchedulerProps,
} from "./WeeklyTimeScheduler.js";
export type { DayOfWeek, WeeklyTimeWindow } from "./types.js";

/**
 * Normalize decoded data into sorted, merged weekly windows without mutating it.
 * Non-arrays produce []; malformed, out-of-range, and off-grid entries are dropped.
 * Minutes must align to 15-minute boundaries; values are never clamped or rounded.
 */
export function normalizeWeeklyTimeWindows(input: unknown): WeeklyTimeWindow[] {
  return normalize(input);
}
