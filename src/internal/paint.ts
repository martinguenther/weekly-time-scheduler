import {
  SLOT_MINUTES,
  slotKeyFromStartMinute,
} from "./constants";
import type { DayOfWeek } from "../types";

export function addPaintedMinutes(
  sourceSet: ReadonlySet<number>,
  dayOfWeek: DayOfWeek,
  startMinutes: readonly number[],
): Set<number> {
  const nextSet = new Set(sourceSet);

  for (const startMinute of startMinutes) {
    nextSet.add(slotKeyFromStartMinute(dayOfWeek, startMinute));
  }

  return nextSet;
}

export function paintMinutesBetween(
  paintDay: DayOfWeek,
  previousMinute: number,
  currentDay: DayOfWeek,
  currentMinute: number,
): number[] {
  if (currentDay !== paintDay) {
    return [];
  }

  const firstMinute = Math.min(previousMinute, currentMinute);
  const lastMinute = Math.max(previousMinute, currentMinute);

  return Array.from(
    { length: (lastMinute - firstMinute) / SLOT_MINUTES + 1 },
    (_, index) => firstMinute + index * SLOT_MINUTES,
  );
}
