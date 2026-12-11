/** @vitest-environment jsdom */

import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import {
  WeeklyTimeScheduler,
  type WeeklyTimeWindow,
} from "../src";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

interface RenderOptions {
  disabled?: boolean;
  initialValue?: readonly WeeklyTimeWindow[];
  readOnly?: boolean;
}

interface RenderedScheduler {
  changes: WeeklyTimeWindow[][];
  container: HTMLDivElement;
  root: Root;
}

const renderedSchedulers: RenderedScheduler[] = [];

function renderScheduler({
  disabled = false,
  initialValue = [],
  readOnly = false,
}: RenderOptions = {}): RenderedScheduler {
  const changes: WeeklyTimeWindow[][] = [];
  const container = document.createElement("div");
  const root = createRoot(container);

  function Harness() {
    const [value, setValue] = useState<WeeklyTimeWindow[]>([...initialValue]);

    return (
      <WeeklyTimeScheduler
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(nextValue) => {
          changes.push(nextValue);
          setValue(nextValue);
        }}
      />
    );
  }

  document.body.append(container);
  act(() => root.render(<Harness />));

  const rendered = { changes, container, root };
  renderedSchedulers.push(rendered);
  return rendered;
}

function cell(container: HTMLElement, label: string): HTMLButtonElement {
  const result = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (button) => button.getAttribute("aria-label")?.startsWith(label),
  );

  if (!result) {
    throw new Error(`Could not find cell: ${label}`);
  }

  return result;
}

function containingSlot(targetCell: HTMLButtonElement): HTMLTableCellElement {
  const result = targetCell.closest("td");

  if (!result) {
    throw new Error("The time cell is not inside a table cell.");
  }

  return result;
}

function dispatchPointer(
  target: EventTarget,
  type: string,
  clientX = 100,
): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      clientX,
      clientY: 20,
    }),
  );
}

function dispatchKey(target: EventTarget, key: string): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key }));
}

afterEach(() => {
  for (const { root } of renderedSchedulers.splice(0)) {
    act(() => root.unmount());
  }

  document.body.replaceChildren();
});

describe("WeeklyTimeScheduler public interface", () => {
  it("keeps a single cell in the tab order and navigates without painting", () => {
    const { changes, container } = renderScheduler({
      initialValue: [{ dayOfWeek: 1, startMinute: 0, endMinute: 60 }],
    });
    const first = cell(container, "Monday, 00:00");
    const tabStops = () => [...container.querySelectorAll("button")].filter(
      (button) => button.tabIndex === 0,
    );
    expect(tabStops()).toHaveLength(1);
    expect(tabStops()[0]).toBe(first);
    first.focus();
    for (const key of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"]) {
      act(() => dispatchKey(document.activeElement!, key));
    }
    const next = cell(container, "Tuesday, 00:15");
    expect(document.activeElement).toBe(next);
    expect(tabStops()).toEqual([next]);
    act(() => dispatchKey(next, "End"));
    expect(document.activeElement).toBe(cell(container, "Tuesday, 23:45"));
    act(() => dispatchKey(document.activeElement!, "Home"));
    expect(document.activeElement).toBe(cell(container, "Tuesday, 00:00"));
    expect(changes).toEqual([]);
  });

  it("offers keyboard access to the block handles and returns to a cell", () => {
    const { container } = renderScheduler({
      initialValue: [{ dayOfWeek: 1, startMinute: 0, endMinute: 60 }],
    });
    const first = cell(container, "Monday, 00:00");
    first.focus();
    for (const label of ["Resize start", "Move", "Resize end"]) {
      act(() => dispatchKey(document.activeElement!, "F2"));
      expect(document.activeElement?.getAttribute("aria-label")).toMatch(
        new RegExp("^" + label),
      );
    }
    act(() => dispatchKey(document.activeElement!, "Escape"));
    expect(document.activeElement).toBe(first);
  });

  it("paints through pointer input and emits normalized windows continuously", () => {
    const { changes, container } = renderScheduler();
    const firstCell = cell(container, "Monday, 09:00 to 09:15");
    const lastCell = cell(container, "Monday, 09:30 to 09:45");
    const firstSlot = containingSlot(firstCell);
    const lastSlot = containingSlot(lastCell);

    act(() => dispatchPointer(firstCell, "pointerdown"));

    expect(changes).toEqual([
      [{ dayOfWeek: 1, startMinute: 540, endMinute: 555 }],
    ]);

    act(() => {
      firstSlot.dispatchEvent(
        new PointerEvent("pointerout", {
          bubbles: true,
          relatedTarget: lastSlot,
        }),
      );
      lastSlot.dispatchEvent(
        new PointerEvent("pointerover", {
          bubbles: true,
          relatedTarget: firstSlot,
        }),
      );
    });
    act(() => dispatchPointer(window, "pointerup"));

    expect(changes.at(-1)).toEqual([
      { dayOfWeek: 1, startMinute: 540, endMinute: 585 },
    ]);
  });

  it("marks a selected block with a pointer click so Delete removes it", () => {
    const { changes, container } = renderScheduler({
      initialValue: [{ dayOfWeek: 1, startMinute: 540, endMinute: 570 }],
    });
    const selectedCell = cell(container, "Monday, 09:00 to 09:15");

    act(() => dispatchPointer(selectedCell, "pointerdown"));
    act(() => dispatchPointer(window, "pointerup"));

    expect(selectedCell.getAttribute("aria-label")).toContain(
      "block marked for deletion",
    );
    expect(selectedCell.getAttribute("aria-keyshortcuts")).toBe("Delete");

    act(() => dispatchKey(selectedCell, "Delete"));
    expect(changes.at(-1)).toEqual([]);
  });

  it("marks and deletes a selected block through the keyboard interface", () => {
    const { changes, container } = renderScheduler();
    const selectedCell = cell(container, "Monday, 09:00 to 09:15");

    act(() => dispatchKey(selectedCell, "Enter"));
    expect(changes.at(-1)).toEqual([
      { dayOfWeek: 1, startMinute: 540, endMinute: 555 },
    ]);

    act(() => dispatchKey(selectedCell, "Enter"));
    expect(selectedCell.getAttribute("aria-label")).toContain(
      "block marked for deletion",
    );

    act(() => dispatchKey(selectedCell, "Delete"));
    expect(changes.at(-1)).toEqual([]);
  });

  it("emits sorted, merged, duplicate-free windows after editing controlled input", () => {
    const { changes, container } = renderScheduler({
      initialValue: [
        { dayOfWeek: 2, startMinute: 600, endMinute: 630 },
        { dayOfWeek: 1, startMinute: 570, endMinute: 615 },
        { dayOfWeek: 1, startMinute: 540, endMinute: 585 },
        { dayOfWeek: 2, startMinute: 600, endMinute: 630 },
        { dayOfWeek: 1, startMinute: 570, endMinute: 600 },
      ],
    });

    act(() => dispatchKey(cell(container, "Monday, 10:15 to 10:30"), "Enter"));

    expect(changes.at(-1)).toEqual([
      { dayOfWeek: 1, startMinute: 540, endMinute: 630 },
      { dayOfWeek: 2, startMinute: 600, endMinute: 630 },
    ]);
  });

  it("resizes and moves a block through its keyboard controls", () => {
    const { changes, container } = renderScheduler({
      initialValue: [{ dayOfWeek: 1, startMinute: 540, endMinute: 600 }],
    });
    const resizeStart = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Resize start of Monday interval at 09:00"]',
    );

    expect(resizeStart).not.toBeNull();
    act(() => dispatchKey(resizeStart!, "ArrowRight"));
    expect(changes.at(-1)).toEqual([
      { dayOfWeek: 1, startMinute: 555, endMinute: 600 },
    ]);

    const move = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Move Monday interval from 09:15 to 10:00"]',
    );

    expect(move).not.toBeNull();
    act(() => dispatchKey(move!, "ArrowRight"));
    expect(changes.at(-1)).toEqual([
      { dayOfWeek: 1, startMinute: 570, endMinute: 615 },
    ]);
  });

  it("resizes a block through a pointer drag", () => {
    const { changes, container } = renderScheduler({
      initialValue: [{ dayOfWeek: 1, startMinute: 540, endMinute: 600 }],
    });

    for (const slot of container.querySelectorAll<HTMLTableCellElement>(
      'td[data-day="1"]',
    )) {
      const slotIndex = Number(slot.dataset.startMinute) / 15;
      const left = slotIndex * 10;

      slot.getBoundingClientRect = () =>
        ({
          bottom: 30,
          height: 20,
          left,
          right: left + 10,
          top: 10,
          width: 10,
          x: left,
          y: 10,
          toJSON: () => ({}),
        }) as DOMRect;
    }

    const resizeEnd = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Resize end of Monday interval at 10:00"]',
    );

    expect(resizeEnd).not.toBeNull();
    act(() => dispatchPointer(resizeEnd!, "pointerdown", 400));
    act(() => dispatchPointer(window, "pointermove", 405));
    act(() => dispatchPointer(window, "pointerup", 405));

    expect(changes.at(-1)).toEqual([
      { dayOfWeek: 1, startMinute: 540, endMinute: 615 },
    ]);
  });

  it.each([
    { mode: "disabled", options: { disabled: true } },
    {
      mode: "read-only",
      options: { readOnly: true },
    },
  ])("does not emit changes when $mode", ({ options }) => {
    const { changes, container } = renderScheduler(options);
    const targetCell = cell(container, "Monday, 09:00 to 09:15");

    act(() => dispatchPointer(targetCell, "pointerdown"));
    act(() => dispatchKey(targetCell, "Enter"));

    expect(changes).toEqual([]);
    expect(targetCell.disabled).toBe(options.disabled ?? false);

    if (options.readOnly) {
      expect(targetCell.getAttribute("aria-disabled")).toBe("true");
    } else {
      expect(
        container
          .querySelector("table")
          ?.getAttribute("aria-disabled"),
      ).toBe("true");
    }
  });
});
