import {
  MINUTES_PER_DAY,
  SLOT_MINUTES,
  slotKeyFromStartMinute,
} from "./constants";
import type { DayOfWeek, WeeklyTimeWindow } from "../types";

function isValidWindow(window: unknown): window is WeeklyTimeWindow {
  return (
    typeof window === "object" &&
    window !== null &&
    !Array.isArray(window) &&
    "dayOfWeek" in window &&
    typeof window.dayOfWeek === "number" &&
    Number.isInteger(window.dayOfWeek) &&
    window.dayOfWeek >= 1 &&
    window.dayOfWeek <= 7 &&
    "startMinute" in window &&
    typeof window.startMinute === "number" &&
    Number.isInteger(window.startMinute) &&
    window.startMinute >= 0 &&
    window.startMinute < MINUTES_PER_DAY &&
    window.startMinute % SLOT_MINUTES === 0 &&
    "endMinute" in window &&
    typeof window.endMinute === "number" &&
    Number.isInteger(window.endMinute) &&
    window.endMinute > window.startMinute &&
    window.endMinute <= MINUTES_PER_DAY &&
    window.endMinute % SLOT_MINUTES === 0
  );
}

export function normalizeWeeklyTimeWindows(
  value: unknown,
): WeeklyTimeWindow[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const sorted = value
    .filter(isValidWindow)
    .map(({ dayOfWeek, startMinute, endMinute }) => ({
      dayOfWeek,
      startMinute,
      endMinute,
    }))
    .sort(
      (left, right) =>
        left.dayOfWeek - right.dayOfWeek ||
        left.startMinute - right.startMinute ||
        left.endMinute - right.endMinute,
    );
  const result: WeeklyTimeWindow[] = [];

  for (const window of sorted) {
    const previous = result.at(-1);

    if (
      previous &&
      previous.dayOfWeek === window.dayOfWeek &&
      window.startMinute <= previous.endMinute
    ) {
      previous.endMinute = Math.max(previous.endMinute, window.endMinute);
      continue;
    }

    result.push(window);
  }

  return result;
}

export function timeWindowsToSlotSet(
  value: readonly WeeklyTimeWindow[],
): Set<number> {
  const result = new Set<number>();

  for (const window of normalizeWeeklyTimeWindows(value)) {
    for (
      let minute = window.startMinute;
      minute < window.endMinute;
      minute += SLOT_MINUTES
    ) {
      result.add(slotKeyFromStartMinute(window.dayOfWeek, minute));
    }
  }

  return result;
}

export function slotSetToTimeWindows(
  selectedSet: ReadonlySet<number>,
): WeeklyTimeWindow[] {
  const windows = [...selectedSet]
    .sort((left, right) => left - right)
    .map((key) => {
      const dayOfWeek = (Math.floor(key / MINUTES_PER_DAY) + 1) as DayOfWeek;
      const startMinute = key % MINUTES_PER_DAY;

      return {
        dayOfWeek,
        startMinute,
        endMinute: startMinute + SLOT_MINUTES,
      };
    });

  return normalizeWeeklyTimeWindows(windows);
}
