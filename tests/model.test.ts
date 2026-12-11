import { describe, expect, it } from "vitest";

import {
  normalizeWeeklyTimeWindows,
  slotSetToTimeWindows,
  timeWindowsToSlotSet,
} from "../src/internal/model";
import type { WeeklyTimeWindow } from "../src/types";

describe("normalizeWeeklyTimeWindows", () => {
  it("sorts and merges adjacent, overlapping, and duplicate windows", () => {
    expect(
      normalizeWeeklyTimeWindows([
        { dayOfWeek: 2, startMinute: 600, endMinute: 615 },
        { dayOfWeek: 1, startMinute: 570, endMinute: 600 },
        { dayOfWeek: 1, startMinute: 540, endMinute: 585 },
        { dayOfWeek: 1, startMinute: 540, endMinute: 585 },
      ]),
    ).toEqual([
      { dayOfWeek: 1, startMinute: 540, endMinute: 600 },
      { dayOfWeek: 2, startMinute: 600, endMinute: 615 },
    ]);
  });

  it("drops invalid or off-grid windows and accepts an end at midnight", () => {
    expect(
      normalizeWeeklyTimeWindows([
        { dayOfWeek: 7, startMinute: 1425, endMinute: 1440 },
        { dayOfWeek: 1, startMinute: 541, endMinute: 600 },
        { dayOfWeek: 8, startMinute: 540, endMinute: 600 },
        { dayOfWeek: 1, startMinute: 600, endMinute: 600 },
      ] as WeeklyTimeWindow[]),
    ).toEqual([{ dayOfWeek: 7, startMinute: 1425, endMinute: 1440 }]);
  });
});

describe("internal slot conversion", () => {
  it("round-trips normalized windows through the cell representation", () => {
    const windows: WeeklyTimeWindow[] = [
      { dayOfWeek: 1, startMinute: 540, endMinute: 570 },
      { dayOfWeek: 1, startMinute: 585, endMinute: 600 },
      { dayOfWeek: 7, startMinute: 1425, endMinute: 1440 },
    ];

    expect(slotSetToTimeWindows(timeWindowsToSlotSet(windows))).toEqual(windows);
  });
});
