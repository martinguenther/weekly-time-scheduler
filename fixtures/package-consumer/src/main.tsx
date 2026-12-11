import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  WeeklyTimeScheduler,
  normalizeWeeklyTimeWindows,
  type WeeklyTimeWindow,
} from "weekly-time-scheduler";
import "weekly-time-scheduler/style.css";

function App() {
  const storedValue: unknown = [
    { dayOfWeek: 1, startMinute: 9 * 60, endMinute: 17 * 60 },
  ];
  const [value, setValue] = useState<WeeklyTimeWindow[]>(() =>
    normalizeWeeklyTimeWindows(storedValue),
  );

  return <WeeklyTimeScheduler value={value} onChange={setValue} />;
}

const rootElement = document.querySelector<HTMLDivElement>("#root");

if (!rootElement) {
  throw new Error("The package consumer root element is missing.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
