import type { KeyboardEvent } from "react";
import { MINUTES_PER_DAY, SLOT_MINUTES } from "./constants";

function nextSlot(key: string, slot: number): number | undefined {
  const minute = slot % MINUTES_PER_DAY;
  const last = MINUTES_PER_DAY - SLOT_MINUTES;

  switch (key) {
    case "ArrowLeft":
      return minute > 0 ? slot - SLOT_MINUTES : slot;
    case "ArrowRight":
      return minute < last ? slot + SLOT_MINUTES : slot;
    case "ArrowUp":
      return Math.max(minute, slot - MINUTES_PER_DAY);
    case "ArrowDown":
      return Math.min(6 * MINUTES_PER_DAY + minute, slot + MINUTES_PER_DAY);
    case "Home":
      return slot - minute;
    case "End":
      return slot - minute + last;
  }
}

export function navigateSchedule(event: KeyboardEvent<HTMLTableElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const table = event.currentTarget;
  const activeCell = table.querySelector<HTMLButtonElement>('button[tabindex="0"]');
  const button = event.target === table ? activeCell : event.target;
  if (!(button instanceof HTMLButtonElement)) return;

  const cell = button.closest("td");
  const block = cell?.dataset.block;
  const slot = button.dataset.slot;

  if (event.key === "Escape" && slot === undefined) {
    event.preventDefault();
    activeCell?.focus();
    return;
  }

  if (event.key === "F2" && block) {
    event.preventDefault();
    // In DOM order the controls are start, move, end, even for one-slot blocks.
    const handles = Array.from(table.querySelectorAll<HTMLButtonElement>(
      `td[data-block="${block}"] button:not([data-slot])`,
    ));
    const next = handles[handles.indexOf(button) + 1];
    (next ?? activeCell)?.focus();
    return;
  }

  if (slot === undefined) return;
  const next = nextSlot(event.key, Number(slot));
  if (next === undefined) return;
  event.preventDefault();
  table.querySelector<HTMLButtonElement>(`button[data-slot="${next}"]`)?.focus();
}
