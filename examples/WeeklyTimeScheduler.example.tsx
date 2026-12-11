import { useState } from "react";

import {
  WeeklyTimeScheduler,
  type DayOfWeek,
  type WeeklyTimeWindow,
} from "../src";
import "../src/style.css";

const WEEKDAYS: DayOfWeek[] = [1, 2, 3, 4, 5];
const BUSINESS_HOURS: WeeklyTimeWindow[] = WEEKDAYS.map(
  (dayOfWeek) => ({
    dayOfWeek,
    startMinute: 9 * 60,
    endMinute: 17 * 60,
  }),
);

export function WeeklyTimeSchedulerExample() {
  const [value, setValue] = useState<WeeklyTimeWindow[]>(BUSINESS_HOURS);

  return (
    <section style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      <h2>Active hours</h2>
      <WeeklyTimeScheduler value={value} onChange={setValue} />
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </section>
  );
}
