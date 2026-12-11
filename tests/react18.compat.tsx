import { useState, version as reactVersion } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { expect, it } from "vitest";

import {
  WeeklyTimeScheduler,
  type WeeklyTimeWindow,
} from "../src";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

it("renders and emits a controlled value with React 18.2", () => {
  expect(reactVersion).toBe("18.2.0");

  const changes: WeeklyTimeWindow[][] = [];
  const container = document.createElement("div");
  const root = createRoot(container);

  function Harness() {
    const [value, setValue] = useState<WeeklyTimeWindow[]>([]);

    return (
      <WeeklyTimeScheduler
        value={value}
        onChange={(nextValue) => {
          changes.push(nextValue);
          setValue(nextValue);
        }}
      />
    );
  }

  try {
    act(() => root.render(<Harness />));

    const firstCell = container.querySelector<HTMLButtonElement>(
      'button[aria-label^="Monday, 00:00 to 00:15"]',
    );

    expect(firstCell).not.toBeNull();
    act(() => {
      firstCell?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }),
      );
    });

    expect(changes.at(-1)).toEqual([
      { dayOfWeek: 1, startMinute: 0, endMinute: 15 },
    ]);
  } finally {
    act(() => root.unmount());
  }
});
