import { useLayoutEffect, useRef, useState } from "react";

import {
  WeeklyTimeScheduler,
  type DayOfWeek,
  type WeeklyTimeWindow,
} from "../index";

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const WEEKDAYS: readonly DayOfWeek[] = [1, 2, 3, 4, 5];
const WEEKEND_DAYS: readonly DayOfWeek[] = [6, 7];

function createWindows(
  days: readonly DayOfWeek[],
  ranges: readonly (readonly [startMinute: number, endMinute: number])[],
): WeeklyTimeWindow[] {
  return days.flatMap((dayOfWeek) =>
    ranges.map(([startMinute, endMinute]) => ({
      dayOfWeek,
      startMinute,
      endMinute,
    })),
  );
}

function createExample() {
  return [
    ...createWindows([1, 2], [[540, 720], [780, 1020]]),
    ...createWindows([3], [[600, 900]]),
    ...createWindows([4], [[540, 720], [780, 1020]]),
    ...createWindows([5], [[480, 780]]),
  ];
}

function createBusinessHours(): WeeklyTimeWindow[] {
  return createWindows(WEEKDAYS, [[9 * 60, 17 * 60]]);
}

function createOutsideBusinessHours(): WeeklyTimeWindow[] {
  return createWindows(WEEKDAYS, [
    [0, 9 * 60],
    [17 * 60, 24 * 60],
  ]);
}

function createWeekend(): WeeklyTimeWindow[] {
  return createWindows(WEEKEND_DAYS, [[0, 24 * 60]]);
}

function formatMinute(minute: number): string {
  if (minute === 24 * 60) {
    return "24:00";
  }

  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function formatSelectedDuration(windows: readonly WeeklyTimeWindow[]): string {
  const hours =
    windows.reduce(
      (total, window) => total + window.endMinute - window.startMinute,
      0,
    ) / 60;

  return `${Number.isInteger(hours) ? hours : hours.toFixed(2)} ${
    hours === 1 ? "hour" : "hours"
  } selected`;
}

export function App() {
  const [schedule, setSchedule] = useState<WeeklyTimeWindow[]>(
    createExample,
  );

  const editor = useRef<HTMLElement>(null);

  // Show the example shifts on small screens when the demo first opens.
  useLayoutEffect(() => {
    const scroller = editor.current?.querySelector(".weekly-time-scheduler__scroll");
    const table = editor.current?.querySelector("table");
    if (!scroller || !table) return;
    const hours = table.rows[0]!.cells;
    scroller.scrollLeft = hours[8]!.offsetLeft - hours[1]!.offsetLeft;
  }, []);

  const days = new Set(schedule.map((window) => window.dayOfWeek)).size;

  return (
    <main className="demo-page">
      <header className="intro">
        <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
          <rect width="48" height="48" rx="13" fill="#2558d7" />
          <path d="M12 15h15m-7 9h16M12 33h9m8 0h7" stroke="white"
            strokeWidth="4" strokeLinecap="round" />
        </svg>
        <div>
          <h1>Weekly Time Scheduler</h1>
          <p>React component by <a href="https://github.com/martinguenther">Martin Guenther</a></p>
        </div>
      </header>
      <section ref={editor} className="settings-card" aria-label="Schedule editor">
        <div className="settings-card__header">
          <div className="schedule-actions">
            <button type="button" onClick={() => setSchedule(createExample())}>
              Example
            </button>
            <button type="button" onClick={() => setSchedule(createBusinessHours())}>
              Weekdays 9–5
            </button>
            <button type="button" onClick={() => setSchedule(createOutsideBusinessHours())}>
              Outside 9–5
            </button>
            <button type="button" onClick={() => setSchedule(createWeekend())}>
              Weekend
            </button>
          </div>
          <button type="button" className="clear" onClick={() => setSchedule([])}>
            Clear
          </button>
        </div>

        <WeeklyTimeScheduler
          value={schedule}
          onChange={setSchedule}
          ariaLabel="Selected weekly schedule"
        />

        <div className="selection-summary" aria-live="polite">
          <strong>{formatSelectedDuration(schedule)}</strong>
          <span>{days} {days === 1 ? "day" : "days"}</span>
          <span>{schedule.length} {schedule.length === 1 ? "block" : "blocks"}</span>
        </div>
        <p className="hint">
          Drag to select time in 15-minute steps. Drag an edge to resize or the
          center grip to move. Select a block to delete it.
        </p>
      </section>
      <details className="payload-panel">
        <summary>Keyboard and touch controls</summary>
        <p className="instructions">
          Use the arrow keys to navigate and Enter or Space to select. On a
          selected cell, press F2 to cycle through the handles and use Left or
          Right to adjust. Escape returns to the grid. Mark a block with Enter
          and press Delete to remove it. On a phone, swipe the hour labels to
          scroll and tap a block to reveal the delete button.
        </p>
      </details>

      <details className="payload-panel">
        <summary>View schedule as JSON</summary>
        {schedule.length > 0 ? (
          <div className="interval-list">
            {schedule.map((window) => (
              <span
                key={`${window.dayOfWeek}-${window.startMinute}`}
                className="interval-chip"
              >
                {DAY_NAMES[window.dayOfWeek - 1]} {formatMinute(window.startMinute)}–
                {formatMinute(window.endMinute)}
              </span>
            ))}
          </div>
        ) : (
          <p className="empty-state">No active intervals selected.</p>
        )}
        <pre>{JSON.stringify(schedule, null, 2)}</pre>
      </details>

      <footer className="demo-footer">
        <span>
          Originally built for <a href="https://www.autoreply365.com">AutoReply365</a>
        </span>
        <span>Open source under the MIT License</span>
      </footer>
    </main>
  );
}
