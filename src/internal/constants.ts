import type { DayOfWeek } from "../types";

export type QuarterHourMinute = 0 | 15 | 30 | 45;

export const SLOT_MINUTES = 15;
export const MINUTES_PER_DAY = 24 * 60;
export const QUARTER_HOUR_MINUTES = [
  0, 15, 30, 45,
] as const satisfies readonly QuarterHourMinute[];

export function slotKeyFromStartMinute(
  dayOfWeek: DayOfWeek,
  startMinute: number,
): number {
  return (dayOfWeek - 1) * MINUTES_PER_DAY + startMinute;
}
