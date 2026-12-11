import { deepStrictEqual } from "node:assert";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import {
  WeeklyTimeScheduler,
  normalizeWeeklyTimeWindows,
} from "weekly-time-scheduler";

if (typeof WeeklyTimeScheduler !== "function") {
  throw new Error("The package JavaScript entry did not export the scheduler.");
}

deepStrictEqual(normalizeWeeklyTimeWindows(null), []);
deepStrictEqual(
  normalizeWeeklyTimeWindows([
    null,
    { dayOfWeek: 1, startMinute: 570, endMinute: 600 },
    { dayOfWeek: 1, startMinute: 540, endMinute: 570 },
    { dayOfWeek: 1, startMinute: -15, endMinute: 30 },
  ]),
  [{ dayOfWeek: 1, startMinute: 540, endMinute: 600 }],
);

const stylesheetUrl = import.meta.resolve("weekly-time-scheduler/style.css");
const stylesheet = await readFile(fileURLToPath(stylesheetUrl), "utf8");

if (!stylesheet.includes(".weekly-time-scheduler")) {
  throw new Error("The package stylesheet did not contain scheduler styles.");
}

console.log("Package JavaScript and CSS exports resolved successfully.");
