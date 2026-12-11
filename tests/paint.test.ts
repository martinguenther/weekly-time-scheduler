import { describe, expect, it } from "vitest";

import { slotKeyFromStartMinute } from "../src/internal/constants";
import {
  addPaintedMinutes,
  paintMinutesBetween,
} from "../src/internal/paint";

describe("addPaintedMinutes", () => {
  it("adds new cells without clearing cells that were already selected", () => {
    const source = new Set([
      slotKeyFromStartMinute(1, 540),
      slotKeyFromStartMinute(1, 570),
    ]);

    expect(
      [...addPaintedMinutes(source, 1, [540, 555])].sort((a, b) => a - b),
    ).toEqual([
      slotKeyFromStartMinute(1, 540),
      slotKeyFromStartMinute(1, 555),
      slotKeyFromStartMinute(1, 570),
    ]);
  });
});

describe("paintMinutesBetween", () => {
  it("fills every quarter-hour slot during a fast forward or reverse move", () => {
    expect(paintMinutesBetween(1, 540, 1, 720)).toEqual([
      540, 555, 570, 585, 600, 615, 630, 645, 660, 675, 690, 705, 720,
    ]);
    expect(paintMinutesBetween(1, 720, 1, 540)).toEqual([
      540, 555, 570, 585, 600, 615, 630, 645, 660, 675, 690, 705, 720,
    ]);
  });

  it("does not paint when the pointer enters a different day row", () => {
    expect(paintMinutesBetween(1, 540, 2, 720)).toEqual([]);
  });
});
