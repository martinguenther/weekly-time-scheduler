import {
  MINUTES_PER_DAY,
  SLOT_MINUTES,
  slotKeyFromStartMinute,
} from "./constants";
import type { DayOfWeek } from "../types";

export type ResizeEdge = "start" | "end";

export interface TimeRange {
  dayOfWeek: DayOfWeek;
  startMinute: number;
  endMinute: number;
}

export interface ResizeTarget {
  edge: ResizeEdge;
  range: TimeRange;
}

export type MoveRangeResult =
  | {
      status: "rejected";
      selectedSet: Set<number>;
      startMinute: number;
    }
  | {
      status: "unchanged";
      selectedSet: Set<number>;
      startMinute: number;
    }
  | {
      status: "moved";
      selectedSet: Set<number>;
      startMinute: number;
    };

function replaceRange(
  sourceSet: ReadonlySet<number>,
  originalRange: TimeRange | null,
  replacementRange: TimeRange | null,
): Set<number> {
  const nextSet = new Set(sourceSet);

  if (originalRange) {
    for (
      let minute = originalRange.startMinute;
      minute < originalRange.endMinute;
      minute += SLOT_MINUTES
    ) {
      nextSet.delete(
        slotKeyFromStartMinute(originalRange.dayOfWeek, minute),
      );
    }
  }

  if (replacementRange) {
    for (
      let minute = replacementRange.startMinute;
      minute < replacementRange.endMinute;
      minute += SLOT_MINUTES
    ) {
      nextSet.add(
        slotKeyFromStartMinute(replacementRange.dayOfWeek, minute),
      );
    }
  }

  return nextSet;
}

export function findRangeStart(
  selectedSet: ReadonlySet<number>,
  dayOfWeek: DayOfWeek,
  selectedStartMinute: number,
): number {
  let rangeStart = selectedStartMinute;

  while (
    rangeStart > 0 &&
    selectedSet.has(
      slotKeyFromStartMinute(dayOfWeek, rangeStart - SLOT_MINUTES),
    )
  ) {
    rangeStart -= SLOT_MINUTES;
  }

  return rangeStart;
}

export function findRangeEnd(
  selectedSet: ReadonlySet<number>,
  dayOfWeek: DayOfWeek,
  selectedStartMinute: number,
): number {
  let rangeEnd = selectedStartMinute + SLOT_MINUTES;

  while (
    rangeEnd < MINUTES_PER_DAY &&
    selectedSet.has(slotKeyFromStartMinute(dayOfWeek, rangeEnd))
  ) {
    rangeEnd += SLOT_MINUTES;
  }

  return rangeEnd;
}

export function deleteRange(
  sourceSet: ReadonlySet<number>,
  range: TimeRange,
): Set<number> {
  return replaceRange(sourceSet, range, null);
}

export function resizeRange(
  sourceSet: ReadonlySet<number>,
  target: ResizeTarget,
  requestedBoundaryMinute: number,
): { boundaryMinute: number; selectedSet: Set<number> } {
  const { edge, range } = target;
  const boundaryMinute =
    edge === "start"
      ? Math.max(
          0,
          Math.min(requestedBoundaryMinute, range.endMinute - SLOT_MINUTES),
        )
      : Math.max(
          range.startMinute + SLOT_MINUTES,
          Math.min(requestedBoundaryMinute, MINUTES_PER_DAY),
        );
  const nextStartMinute =
    edge === "start" ? boundaryMinute : range.startMinute;
  const nextEndMinute = edge === "end" ? boundaryMinute : range.endMinute;
  const nextSet = replaceRange(sourceSet, range, {
    dayOfWeek: range.dayOfWeek,
    startMinute: nextStartMinute,
    endMinute: nextEndMinute,
  });

  return { boundaryMinute, selectedSet: nextSet };
}

export function moveRange(
  sourceSet: ReadonlySet<number>,
  range: TimeRange,
  requestedStartMinute: number,
): MoveRangeResult {
  const durationMinutes = range.endMinute - range.startMinute;
  const startMinute = Math.max(
    0,
    Math.min(requestedStartMinute, MINUTES_PER_DAY - durationMinutes),
  );
  const endMinute = startMinute + durationMinutes;
  const otherSelections = replaceRange(sourceSet, range, null);

  const touchesAnotherRange =
    (startMinute > 0 &&
      otherSelections.has(
        slotKeyFromStartMinute(range.dayOfWeek, startMinute - SLOT_MINUTES),
      )) ||
    (endMinute < MINUTES_PER_DAY &&
      otherSelections.has(slotKeyFromStartMinute(range.dayOfWeek, endMinute)));
  let overlapsAnotherRange = false;

  for (
    let minute = startMinute;
    minute < endMinute && !overlapsAnotherRange;
    minute += SLOT_MINUTES
  ) {
    overlapsAnotherRange = otherSelections.has(
      slotKeyFromStartMinute(range.dayOfWeek, minute),
    );
  }

  if (touchesAnotherRange || overlapsAnotherRange) {
    return {
      status: "rejected",
      selectedSet: new Set(sourceSet),
      startMinute: range.startMinute,
    };
  }

  const selectedSet = replaceRange(otherSelections, null, {
    dayOfWeek: range.dayOfWeek,
    startMinute,
    endMinute,
  });

  return {
    status: startMinute === range.startMinute ? "unchanged" : "moved",
    selectedSet,
    startMinute,
  };
}

export function moveRangeInDirection(
  sourceSet: ReadonlySet<number>,
  range: TimeRange,
  direction: -1 | 1,
): MoveRangeResult {
  const durationMinutes = range.endMinute - range.startMinute;
  const latestStartMinute = MINUTES_PER_DAY - durationMinutes;

  for (
    let requestedStartMinute = range.startMinute + direction * SLOT_MINUTES;
    requestedStartMinute >= 0 && requestedStartMinute <= latestStartMinute;
    requestedStartMinute += direction * SLOT_MINUTES
  ) {
    const result = moveRange(sourceSet, range, requestedStartMinute);

    if (result.status === "moved") {
      return result;
    }
  }

  return moveRange(sourceSet, range, range.startMinute);
}

export function middleSlotStart(range: TimeRange): number {
  const slotCount = (range.endMinute - range.startMinute) / SLOT_MINUTES;
  return range.startMinute + Math.floor((slotCount - 1) / 2) * SLOT_MINUTES;
}
