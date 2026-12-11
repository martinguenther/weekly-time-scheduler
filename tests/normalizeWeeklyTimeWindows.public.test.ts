import { describe, expect, it } from "vitest";

import { normalizeWeeklyTimeWindows } from "../src";

describe("public normalization of decoded data", () => {
  it.each([undefined, null, false, 42, "[]", {}, { windows: [] }])(
    "returns an empty array for non-array input %j",
    (input) => {
      expect(normalizeWeeklyTimeWindows(input)).toEqual([]);
    },
  );

  it("drops malformed, out-of-range, reversed, and off-grid entries without coercion", () => {
    const valid = { dayOfWeek: 7, startMinute: 1425, endMinute: 1440 };
    const input: unknown = [
      null, undefined, false, 12, "window", [], {},
      { ...valid, dayOfWeek: "7" },
      { ...valid, dayOfWeek: 0 },
      { ...valid, dayOfWeek: 8 },
      { ...valid, dayOfWeek: 1.5 },
      { ...valid, startMinute: "1425" },
      { ...valid, startMinute: -15 },
      { ...valid, startMinute: 1440 },
      { ...valid, startMinute: 1426 },
      { ...valid, startMinute: 1425.5 },
      { ...valid, startMinute: NaN },
      { ...valid, endMinute: "1440" },
      { ...valid, endMinute: 1455 },
      { ...valid, endMinute: Infinity },
      { ...valid, endMinute: 1425 },
      { ...valid, endMinute: 1410 },
      { ...valid, endMinute: 1439 },
      { dayOfWeek: 1, startMinute: 0 },
      valid,
    ];

    expect(normalizeWeeklyTimeWindows(input)).toEqual([valid]);
  });

  it("sorts and merges within each day, strips extra fields, and leaves input untouched", () => {
    const input = Object.freeze([
      Object.freeze({ dayOfWeek: 2, startMinute: 0, endMinute: 30 }),
      Object.freeze({ dayOfWeek: 1, startMinute: 570, endMinute: 600 }),
      Object.freeze({ dayOfWeek: 1, startMinute: 540, endMinute: 585, extra: "ignored" }),
      Object.freeze({ dayOfWeek: 1, startMinute: 540, endMinute: 585 }),
      Object.freeze({ dayOfWeek: 1, startMinute: 600, endMinute: 615 }),
      Object.freeze({ dayOfWeek: 1, startMinute: 630, endMinute: 645 }),
      Object.freeze({ dayOfWeek: 1, startMinute: 1425, endMinute: 1440 }),
    ]);
    const before = JSON.stringify(input);
    const result = normalizeWeeklyTimeWindows(input);

    expect(result).toEqual([
      { dayOfWeek: 1, startMinute: 540, endMinute: 615 },
      { dayOfWeek: 1, startMinute: 630, endMinute: 645 },
      { dayOfWeek: 1, startMinute: 1425, endMinute: 1440 },
      { dayOfWeek: 2, startMinute: 0, endMinute: 30 },
    ]);
    expect(normalizeWeeklyTimeWindows(result)).toEqual(result);
    result[3].endMinute = 60;
    expect(JSON.stringify(input)).toBe(before);
  });
});
