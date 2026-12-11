import { describe, expect, it } from "vitest";

import { slotKeyFromStartMinute } from "../src/internal/constants";
import {
  findRangeEnd,
  findRangeStart,
  deleteRange,
  moveRange,
  moveRangeInDirection,
  resizeRange,
  type ResizeTarget,
  type TimeRange,
} from "../src/internal/resize";

const monday = 1;

function selectedMinutes(...startMinutes: number[]): Set<number> {
  return new Set(
    startMinutes.map((minute) => slotKeyFromStartMinute(monday, minute)),
  );
}

function startTarget(startMinute: number, endMinute: number): ResizeTarget {
  return {
    edge: "start",
    range: { dayOfWeek: monday, startMinute, endMinute },
  };
}

function endTarget(startMinute: number, endMinute: number): ResizeTarget {
  return {
    edge: "end",
    range: { dayOfWeek: monday, startMinute, endMinute },
  };
}

describe("resizeRange", () => {
  it("expands and shrinks a range while preserving unrelated selections", () => {
    const source = selectedMinutes(480, 540, 555, 570, 585, 720);

    const expanded = resizeRange(source, startTarget(540, 600), 510);
    expect([...expanded.selectedSet].sort((a, b) => a - b)).toEqual([
      ...selectedMinutes(480, 510, 525, 540, 555, 570, 585, 720),
    ].sort((a, b) => a - b));

    const shrunk = resizeRange(source, endTarget(540, 600), 570);
    expect([...shrunk.selectedSet].sort((a, b) => a - b)).toEqual([
      ...selectedMinutes(480, 540, 555, 720),
    ].sort((a, b) => a - b));
  });

  it("clamps a range to the day and a minimum of one slot", () => {
    const source = selectedMinutes(540, 555);

    expect(resizeRange(source, startTarget(540, 570), -60).boundaryMinute).toBe(
      0,
    );
    expect(resizeRange(source, startTarget(540, 570), 570).boundaryMinute).toBe(
      555,
    );
    expect(resizeRange(source, endTarget(540, 570), 540).boundaryMinute).toBe(
      555,
    );
    expect(resizeRange(source, endTarget(540, 570), 1500).boundaryMinute).toBe(
      1440,
    );
  });

  it("discovers the outer boundary after expansion merges adjacent ranges", () => {
    const source = selectedMinutes(540, 555, 600, 615);
    const { selectedSet } = resizeRange(source, endTarget(540, 570), 600);

    expect(findRangeStart(selectedSet, monday, 540)).toBe(540);
    expect(findRangeEnd(selectedSet, monday, 585)).toBe(630);
  });
});

describe("deleteRange", () => {
  it("deletes only the marked range and preserves other selections", () => {
    const source = selectedMinutes(480, 540, 555, 570, 720);

    expect([
      ...deleteRange(source, {
        dayOfWeek: monday,
        startMinute: 540,
        endMinute: 585,
      }),
    ].sort((a, b) => a - b)).toEqual(
      [...selectedMinutes(480, 720)].sort((a, b) => a - b),
    );
  });
});

describe("moveRange", () => {
  it("moves the whole range without changing its duration or unrelated selections", () => {
    const source = selectedMinutes(480, 540, 555, 570, 585, 720);
    const result = moveRange(
      source,
      { dayOfWeek: monday, startMinute: 540, endMinute: 600 },
      630,
    );

    expect(result.status).toBe("moved");
    expect(result.startMinute).toBe(630);
    expect([...result.selectedSet].sort((a, b) => a - b)).toEqual([
      ...selectedMinutes(480, 630, 645, 660, 675, 720),
    ].sort((a, b) => a - b));
  });

  it("clamps the moved range to the start and end of the day", () => {
    const source = selectedMinutes(540, 555, 570, 585);
    const range: TimeRange = {
      dayOfWeek: monday,
      startMinute: 540,
      endMinute: 600,
    };

    expect(moveRange(source, range, -30).startMinute).toBe(0);
    expect(moveRange(source, range, 1440).startMinute).toBe(1380);
  });

  it("rejects destinations that overlap or merge with another range", () => {
    const source = selectedMinutes(540, 555, 600, 615);
    const range: TimeRange = {
      dayOfWeek: monday,
      startMinute: 540,
      endMinute: 570,
    };

    expect(moveRange(source, range, 585).status).toBe("rejected");
    expect(moveRange(source, range, 570).status).toBe("rejected");
    expect(moveRange(source, range, 630).status).toBe("rejected");
    expect(moveRange(source, range, 645).status).toBe("moved");
  });

  it("finds the next free position past a collision for keyboard movement", () => {
    const source = selectedMinutes(540, 555, 585, 600);
    const range: TimeRange = {
      dayOfWeek: monday,
      startMinute: 540,
      endMinute: 570,
    };

    const result = moveRangeInDirection(source, range, 1);

    expect(result.status).toBe("moved");
    expect(result.startMinute).toBe(630);
  });
});
