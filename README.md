# Weekly Time Scheduler

A controlled React component for editing recurring weekly hours. Drag across a day to select 15-minute slots, adjust a block by its edges, or move it within the day. Your app receives sorted time windows ready to save as JSON.

[Try the demo](https://martinguenther.github.io/weekly-time-scheduler/) · [Releases](https://github.com/martinguenther/weekly-time-scheduler/releases) · [Styling guide](docs/styling.md)

![Weekly schedule with split shifts on Monday, Tuesday and Thursday, shorter shifts on Wednesday and Friday, and a free weekend](https://raw.githubusercontent.com/martinguenther/weekly-time-scheduler/main/docs/scheduler.png)

## Install

Use React 18.2+ within the React 18 series or React 19, with an ESM bundler that handles CSS imports. Install the built package from a GitHub Release. This project has no npm registry release.

```sh
npm install https://github.com/martinguenther/weekly-time-scheduler/releases/download/v0.2.0/weekly-time-scheduler-0.2.0.tgz
```

You can also build from a source checkout with Node.js 22.12+ and npm. Run `npm ci` and `npm pack` in the checkout, then run `npm install /path/to/weekly-time-scheduler-0.2.0.tgz` in your app. Packing runs the library build automatically.

## Quick start

Import the stylesheet once. Store the value in your app and pass each change back to the component.

```tsx
import { useState } from "react";
import {
  WeeklyTimeScheduler,
  type WeeklyTimeWindow,
} from "weekly-time-scheduler";
import "weekly-time-scheduler/style.css";

export function Availability() {
  const [hours, setHours] = useState<WeeklyTimeWindow[]>([
    { dayOfWeek: 1, startMinute: 540, endMinute: 1020 },
  ]);

  return (
    <WeeklyTimeScheduler
      value={hours}
      onChange={setHours}
      ariaLabel="Weekly availability"
    />
  );
}
```

The example selects Monday from 09:00 to 17:00. Changes arrive continuously while dragging. Update local state immediately and debounce expensive operations such as saving to a server.

## Component API

The package exports `WeeklyTimeScheduler`, `normalizeWeeklyTimeWindows`, and the types `WeeklyTimeSchedulerProps`, `WeeklyTimeWindow` and `DayOfWeek`.

| Prop | Type | Behavior |
| --- | --- | --- |
| `value` | `readonly WeeklyTimeWindow[]` | Required. Pass an empty array to clear the week. |
| `onChange` | `(windows: WeeklyTimeWindow[]) => void` | Required. Receives the complete normalized selection. |
| `disabled` | `boolean` | Disables editing and cell focus. Defaults to false. |
| `readOnly` | `boolean` | Keeps cells focusable for inspection and prevents edits. Defaults to false. |
| `className` | `string` | Adds a class to the root element. |
| `dayLabels` | Readonly tuple of seven strings | Monday through Sunday in order. Defaults to English. |
| `ariaLabel` | `string` | Accessible table name. Defaults to “Weekly schedule”. |

### Time windows

Each window represents local clock time on one weekday. Your application decides which time zone applies and how to handle clock changes.

| Field | Meaning |
| --- | --- |
| `dayOfWeek` | Monday is 1 and Sunday is 7. |
| `startMinute` | Inclusive start, measured in minutes after midnight. |
| `endMinute` | Exclusive end. Use 1440 for the end of the day. |

Both minute values must be multiples of 15, with `0 <= startMinute < endMinute <= 1440`. Split overnight hours at midnight. For example, Friday 22:00 to Saturday 02:00 becomes two windows.

```json
[
  { "dayOfWeek": 5, "startMinute": 1320, "endMinute": 1440 },
  { "dayOfWeek": 6, "startMinute": 0, "endMinute": 120 }
]
```

Use the normalizer when loading decoded data from storage or an API.

```ts
import { normalizeWeeklyTimeWindows } from "weekly-time-scheduler";

const hours = normalizeWeeklyTimeWindows(await response.json());
```

The helper accepts `unknown`, returns an empty array for non-arrays, and drops malformed, out-of-range or off-grid entries. It sorts by weekday and start time, merges overlapping or adjacent ranges within a day, removes duplicates and returns fresh objects containing only the three fields above. It leaves the input untouched. Parse JSON strings before calling it.

## Controls

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Navigate | Scroll horizontally using the hour labels | Tab into the week, then use arrows. Home and End go to the first and last cells of the day. |
| Select | Drag across a row | Enter or Space on an empty cell |
| Move or resize | Drag the center grip or an edge | On a selected cell press F2 to cycle through start, move and end. Use Left or Right to adjust. Escape returns to the cell. |
| Remove a block | Tap or click it, then choose **Delete selected block** | Mark it with Enter or Space, then press Delete. Escape cancels the mark. |

The editor targets modern browsers with pointer events. Use it in a client component. Server rendering is untested. The stylesheet is scoped to the scheduler and inherits your app’s typography. See the [styling guide](docs/styling.md) for all 12 theme variables, dark mode and Tailwind examples.

## Development

Run `npm ci` and `npm run dev` for the demo. See [Contributing](https://github.com/martinguenther/weekly-time-scheduler/blob/main/CONTRIBUTING.md) for tests and package checks.

## About this project

I originally built Weekly Time Scheduler for [AutoReply365](https://www.autoreply365.com). I decided to open-source it so other developers can easily integrate it into their own applications.

It's free for everyone to use, modify, and distribute, including in commercial projects, under the [MIT License](LICENSE).

Created by [Martin Guenther](https://github.com/martinguenther).
