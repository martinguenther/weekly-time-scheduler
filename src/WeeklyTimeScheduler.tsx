import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import {
  MINUTES_PER_DAY,
  QUARTER_HOUR_MINUTES,
  SLOT_MINUTES,
  slotKeyFromStartMinute,
  type QuarterHourMinute,
} from "./internal/constants";
import {
  slotSetToTimeWindows,
  timeWindowsToSlotSet,
} from "./internal/model";
import {
  deleteRange,
  findRangeEnd,
  findRangeStart,
  middleSlotStart,
  type ResizeTarget,
  type TimeRange,
} from "./internal/resize";
import {
  addPaintedMinutes,
  paintMinutesBetween,
} from "./internal/paint";
import { navigateSchedule } from "./internal/navigation";
import { useRangeInteractions } from "./internal/useRangeInteractions";
import type { DayOfWeek, WeeklyTimeWindow } from "./types.js";

export interface WeeklyTimeSchedulerProps {
  value: readonly WeeklyTimeWindow[];
  onChange: (value: WeeklyTimeWindow[]) => void;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  dayLabels?: readonly [string, string, string, string, string, string, string];
  /** Accessible label for the entire grid. */
  ariaLabel?: string;
}

interface PaintInteraction {
  dayOfWeek: DayOfWeek;
  lastMinute: number;
  moved: boolean;
  startClientX: number;
  startClientY: number;
  startedRange: TimeRange | null;
  visitedKeys: Set<number>;
}

const DEFAULT_DAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const SLOTS_PER_HOUR = 60 / SLOT_MINUTES;
const TIME_SLOTS = HOURS.flatMap((hour) =>
  QUARTER_HOUR_MINUTES.map((minute) => ({ hour, minute })),
);
const DAYS = Array.from({ length: 7 }, (_, index) => (index + 1) as DayOfWeek);

function slotKey(
  dayOfWeek: DayOfWeek,
  hour: number,
  minute: QuarterHourMinute,
): number {
  return slotKeyFromStartMinute(dayOfWeek, hour * 60 + minute);
}

function formatTime(hour: number, minute: number): string {
  if (hour === 24) {
    return "24:00";
  }

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

interface ResizeHandleProps {
  dayLabel: string;
  target: ResizeTarget;
  visible: boolean;
  onKeyDown: (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    target: ResizeTarget,
  ) => void;
  onPointerDown: (
    event: ReactPointerEvent<HTMLButtonElement>,
    target: ResizeTarget,
  ) => void;
}

function ResizeHandle({
  dayLabel,
  target,
  visible,
  onKeyDown,
  onPointerDown,
}: ResizeHandleProps) {
  const boundaryMinute =
    target.edge === "start"
      ? target.range.startMinute
      : target.range.endMinute;

  return (
    <button
      type="button"
      className={`weekly-time-scheduler__resize-handle weekly-time-scheduler__resize-handle--${target.edge}`}
      aria-label={`Resize ${target.edge} of ${dayLabel} interval at ${formatTime(
        Math.floor(boundaryMinute / 60),
        boundaryMinute % 60,
      )}`}
      tabIndex={-1}
      aria-keyshortcuts="ArrowLeft ArrowRight F2 Escape"
      data-boundary-minute={boundaryMinute}
      data-resize-day={target.range.dayOfWeek}
      data-resize-edge={target.edge}
      data-visible={visible ? "true" : "false"}
      title={`Drag to resize ${target.edge}; use Left and Right arrow keys`}
      onPointerDown={(event) => onPointerDown(event, target)}
      onKeyDown={(event) => onKeyDown(event, target)}
    />
  );
}

interface MoveHandleProps {
  dayLabel: string;
  range: TimeRange;
  visible: boolean;
  onKeyDown: (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    range: TimeRange,
  ) => void;
  onPointerDown: (
    event: ReactPointerEvent<HTMLButtonElement>,
    range: TimeRange,
  ) => void;
}

function MoveHandle({
  dayLabel,
  range,
  visible,
  onKeyDown,
  onPointerDown,
}: MoveHandleProps) {
  const slotCount = (range.endMinute - range.startMinute) / SLOT_MINUTES;

  return (
    <button
      type="button"
      className="weekly-time-scheduler__move-handle"
      aria-label={`Move ${dayLabel} interval from ${formatTime(
        Math.floor(range.startMinute / 60),
        range.startMinute % 60,
      )} to ${formatTime(
        Math.floor(range.endMinute / 60),
        range.endMinute % 60,
      )}`}
      tabIndex={-1}
      aria-keyshortcuts="ArrowLeft ArrowRight F2 Escape"
      data-move-day={range.dayOfWeek}
      data-range-start-minute={range.startMinute}
      data-centered-on-boundary={slotCount % 2 === 0 ? "true" : "false"}
      data-visible={visible ? "true" : "false"}
      title="Drag to move this interval; use Left and Right arrow keys"
      onPointerDown={(event) => onPointerDown(event, range)}
      onKeyDown={(event) => onKeyDown(event, range)}
    />
  );
}

export function WeeklyTimeScheduler({
  value,
  onChange,
  disabled = false,
  readOnly = false,
  className,
  dayLabels = DEFAULT_DAY_LABELS,
  ariaLabel = "Weekly schedule",
}: WeeklyTimeSchedulerProps) {
  const controlledSet = useMemo(() => timeWindowsToSlotSet(value), [value]);

  const [interactionSet, setInteractionSet] = useState<Set<number> | null>(null);
  const interactionSetRef = useRef<Set<number> | null>(null);
  const paintInteractionRef = useRef<PaintInteraction | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [hoveredRangeKey, setHoveredRangeKey] = useState<string | null>(null);
  const [activeSlot, setActiveSlot] = useState(0);
  const [markedRange, setMarkedRange] = useState<TimeRange | null>(null);

  const renderedSet = interactionSet ?? controlledSet;
  const canEdit = !disabled && !readOnly;

  useEffect(() => {
    if (markedRange === null) {
      return;
    }

    let rangeStillMatches = true;

    for (
      let minute = markedRange.startMinute;
      minute < markedRange.endMinute && rangeStillMatches;
      minute += SLOT_MINUTES
    ) {
      rangeStillMatches = controlledSet.has(
        slotKeyFromStartMinute(markedRange.dayOfWeek, minute),
      );
    }

    const joinsPreviousRange =
      markedRange.startMinute > 0 &&
      controlledSet.has(
        slotKeyFromStartMinute(
          markedRange.dayOfWeek,
          markedRange.startMinute - SLOT_MINUTES,
        ),
      );
    const joinsNextRange =
      markedRange.endMinute < MINUTES_PER_DAY &&
      controlledSet.has(
        slotKeyFromStartMinute(markedRange.dayOfWeek, markedRange.endMinute),
      );

    if (!rangeStillMatches || joinsPreviousRange || joinsNextRange) {
      setMarkedRange(null);
    }
  }, [controlledSet, markedRange]);

  const emitSet = useCallback(
    (nextSet: Set<number>) => {
      onChange(slotSetToTimeWindows(nextSet));
    },
    [onChange],
  );

  const markRange = useCallback((range: TimeRange) => {
    setMarkedRange(range);
  }, []);

  const {
    beginMove,
    beginResize,
    isMoving,
    isResizing,
    moveFromKeyboard,
    resizeFromKeyboard,
  } = useRangeInteractions({
    canEdit,
    controlledSet,
    emitSet,
    gridRef,
    interactionSetRef,
    markRange,
    setInteractionSet,
  });

  const finishDrag = useCallback((event: Event) => {
    const paintInteraction = paintInteractionRef.current;

    if (paintInteraction === null) {
      return;
    }

    if (
      event.type === "pointerup" &&
      !paintInteraction.moved &&
      paintInteraction.startedRange !== null
    ) {
      setMarkedRange(paintInteraction.startedRange);
      gridRef.current?.focus({ preventScroll: true });
    }

    paintInteractionRef.current = null;
    interactionSetRef.current = null;
    setInteractionSet(null);
  }, []);

  const trackDragMovement = useCallback((event: PointerEvent) => {
    const paintInteraction = paintInteractionRef.current;

    if (
      paintInteraction !== null &&
      Math.hypot(
        event.clientX - paintInteraction.startClientX,
        event.clientY - paintInteraction.startClientY,
      ) > 4
    ) {
      paintInteraction.moved = true;
    }
  }, []);

  useEffect(() => {
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    window.addEventListener("blur", finishDrag);
    window.addEventListener("pointermove", trackDragMovement);

    return () => {
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
      window.removeEventListener("blur", finishDrag);
      window.removeEventListener("pointermove", trackDragMovement);
    };
  }, [finishDrag, trackDragMovement]);

  const paintMinutes = useCallback(
    (dayOfWeek: DayOfWeek, startMinutes: readonly number[]) => {
      if (!canEdit || startMinutes.length === 0) {
        return;
      }

      const paintInteraction = paintInteractionRef.current;

      if (paintInteraction === null) {
        return;
      }

      const unvisitedMinutes: number[] = [];

      for (const startMinute of startMinutes) {
        const key = slotKeyFromStartMinute(dayOfWeek, startMinute);

        if (paintInteraction.visitedKeys.has(key)) {
          continue;
        }

        paintInteraction.visitedKeys.add(key);
        unvisitedMinutes.push(startMinute);
      }

      const source = interactionSetRef.current ?? controlledSet;
      const nextSet = addPaintedMinutes(source, dayOfWeek, unvisitedMinutes);

      if (nextSet.size === source.size) {
        return;
      }

      interactionSetRef.current = nextSet;
      setInteractionSet(nextSet);
      emitSet(nextSet);
    },
    [canEdit, controlledSet, emitSet],
  );

  const beginDrag = useCallback(
    (
      event: ReactPointerEvent<HTMLButtonElement>,
      dayOfWeek: DayOfWeek,
      hour: number,
      minute: QuarterHourMinute,
    ) => {
      if (!canEdit || event.button !== 0) {
        return;
      }

      event.preventDefault();

      const key = slotKey(dayOfWeek, hour, minute);
      const startMinute = hour * 60 + minute;
      setActiveSlot(key);
      const startSet = new Set(controlledSet);
      const startedRange = startSet.has(key)
        ? {
            dayOfWeek,
            startMinute: findRangeStart(startSet, dayOfWeek, startMinute),
            endMinute: findRangeEnd(startSet, dayOfWeek, startMinute),
          }
        : null;

      setMarkedRange(null);
      paintInteractionRef.current = {
        dayOfWeek,
        lastMinute: startMinute,
        moved: false,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startedRange,
        visitedKeys: new Set<number>(),
      };
      interactionSetRef.current = startSet;
      setInteractionSet(startSet);

      paintMinutes(dayOfWeek, [startMinute]);
    },
    [canEdit, controlledSet, paintMinutes],
  );

  const enterCell = useCallback(
    (
      dayOfWeek: DayOfWeek,
      hour: number,
      minute: QuarterHourMinute,
    ) => {
      const paintInteraction = paintInteractionRef.current;

      if (paintInteraction === null) {
        return;
      }

      const currentMinute = hour * 60 + minute;
      if (
        dayOfWeek !== paintInteraction.dayOfWeek ||
        currentMinute !== paintInteraction.lastMinute
      ) {
        paintInteraction.moved = true;
      }

      const startMinutes = paintMinutesBetween(
        paintInteraction.dayOfWeek,
        paintInteraction.lastMinute,
        dayOfWeek,
        currentMinute,
      );

      if (startMinutes.length === 0) {
        return;
      }

      paintInteraction.lastMinute = currentMinute;
      paintMinutes(paintInteraction.dayOfWeek, startMinutes);
    },
    [paintMinutes],
  );

  const activateCellFromKeyboard = useCallback(
    (
      dayOfWeek: DayOfWeek,
      hour: number,
      minute: QuarterHourMinute,
    ) => {
      if (!canEdit) {
        return;
      }

      const key = slotKey(dayOfWeek, hour, minute);

      if (controlledSet.has(key)) {
        const startMinute = hour * 60 + minute;
        setMarkedRange({
          dayOfWeek,
          startMinute: findRangeStart(controlledSet, dayOfWeek, startMinute),
          endMinute: findRangeEnd(controlledSet, dayOfWeek, startMinute),
        });
        return;
      }

      setMarkedRange(null);
      const nextSet = new Set(controlledSet);
      nextSet.add(key);
      emitSet(nextSet);
    },
    [canEdit, controlledSet, emitSet],
  );

  function deleteMarkedRange() {
    if (!canEdit || !markedRange) return;
    // A focus ring on an empty slot can look like part of the deleted block.
    gridRef.current?.querySelector("table")?.focus({ preventScroll: true });
    setMarkedRange(null);
    emitSet(deleteRange(controlledSet, markedRange));
  }

  function trackCapturedPointer(event: ReactPointerEvent<HTMLTableElement>) {
    if (!paintInteractionRef.current || event.pointerType === "mouse") return;
    // Touch and pen can keep sending events to the initial cell throughout a drag.
    const cell = event.currentTarget.ownerDocument
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLTableCellElement>("td[data-time-grid-cell]");
    if (!cell || !event.currentTarget.contains(cell)) return;
    const minute = Number(cell.dataset.startMinute);
    enterCell(
      Number(cell.dataset.day) as DayOfWeek,
      Math.floor(minute / 60),
      (minute % 60) as QuarterHourMinute,
    );
  }

  const gridClassName = [
    "weekly-time-scheduler",
    isResizing ? "weekly-time-scheduler--resizing" : "",
    isMoving ? "weekly-time-scheduler--moving" : "",
    disabled ? "weekly-time-scheduler--disabled" : "",
    readOnly ? "weekly-time-scheduler--readonly" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={gridRef}
      className={gridClassName}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (!canEdit || !markedRange) return;
        if (event.key === "Delete") {
          event.preventDefault();
          deleteMarkedRange();
        } else if (event.key === "Escape") {
          setMarkedRange(null);
        }
      }}
    >
      <div className="weekly-time-scheduler__scroll">
        <table
          className="weekly-time-scheduler__matrix"
          tabIndex={-1}
          aria-label={ariaLabel}
          onKeyDown={navigateSchedule}
          onPointerMove={trackCapturedPointer}
          aria-disabled={disabled || undefined}
        >
          <thead>
            <tr>
              <th
                className="weekly-time-scheduler__corner"
                scope="col"
                aria-label="Day"
              />

              {HOURS.map((hour) => (
                <th
                  key={`header-${hour}`}
                  className="weekly-time-scheduler__hour-label"
                  scope="colgroup"
                  colSpan={SLOTS_PER_HOUR}
                  aria-label={`${formatTime(hour, 0)} to ${formatTime(hour + 1, 0)}`}
                >
                  {String(hour).padStart(2, "0")}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {DAYS.map((dayOfWeek, dayIndex) => {
              const dayLabel = dayLabels[dayIndex]!;

              return (
                <tr key={dayOfWeek}>
                  <th className="weekly-time-scheduler__day-label" scope="row">
                    {dayLabel}
                  </th>

                  {TIME_SLOTS.map(({ hour, minute }) => {
                    const key = slotKey(dayOfWeek, hour, minute);
                    const selected = renderedSet.has(key);
                    const startMinute = hour * 60 + minute;
                    const endMinute = startMinute + SLOT_MINUTES;
                    const previousSelected =
                      startMinute > 0 &&
                      renderedSet.has(
                        slotKeyFromStartMinute(
                          dayOfWeek,
                          startMinute - SLOT_MINUTES,
                        ),
                      );
                    const nextSelected =
                      endMinute < MINUTES_PER_DAY &&
                      renderedSet.has(
                        slotKeyFromStartMinute(dayOfWeek, endMinute),
                      );
                    const isRangeStart = selected && !previousSelected;
                    const isRangeEnd = selected && !nextSelected;
                    const rangeStartMinute = selected
                      ? findRangeStart(renderedSet, dayOfWeek, startMinute)
                      : startMinute;
                    const rangeEndMinute = selected
                      ? findRangeEnd(renderedSet, dayOfWeek, startMinute)
                      : endMinute;
                    const range: TimeRange = {
                      dayOfWeek,
                      startMinute: rangeStartMinute,
                      endMinute: rangeEndMinute,
                    };
                    const rangeKey = `${dayOfWeek}:${rangeStartMinute}:${rangeEndMinute}`;
                    const marked =
                      selected &&
                      markedRange?.dayOfWeek === dayOfWeek &&
                      startMinute >= markedRange.startMinute &&
                      startMinute < markedRange.endMinute;
                    const isMarkedRangeStart =
                      marked && startMinute === markedRange.startMinute;
                    const isMarkedRangeEnd =
                      marked && endMinute === markedRange.endMinute;
                    const isMoveHandleCell =
                      selected && startMinute === middleSlotStart(range);
                    const accessibleLabel = `${dayLabel}, ${formatTime(
                      hour,
                      minute,
                    )} to ${formatTime(
                      Math.floor(endMinute / 60),
                      endMinute % 60,
                    )}`;

                    return (
                      <td
                        key={key}
                        className={`weekly-time-scheduler__cell-container${
                          minute === 45
                            ? " weekly-time-scheduler__cell-container--hour-end"
                            : ""
                        }${
                          isRangeStart && isRangeEnd
                            ? " weekly-time-scheduler__cell-container--single-slot-range"
                            : ""
                        }${
                          rangeEndMinute - rangeStartMinute <= 4 * SLOT_MINUTES
                            ? " weekly-time-scheduler__cell-container--short-range"
                            : ""
                        }${
                          isMarkedRangeStart
                            ? " weekly-time-scheduler__cell-container--marked-range-start"
                            : ""
                        }${
                          isMarkedRangeEnd
                            ? " weekly-time-scheduler__cell-container--marked-range-end"
                            : ""
                        }`}
                        data-day={dayOfWeek}
                        data-block={canEdit && selected ? rangeKey : undefined}
                        data-marked={marked ? "true" : "false"}
                        data-start-minute={startMinute}
                        data-time-grid-cell="true"
                        onPointerEnter={() => {
                          enterCell(dayOfWeek, hour, minute);

                          if (selected) {
                            setHoveredRangeKey(rangeKey);
                          }
                        }}
                        onPointerLeave={() => {
                          setHoveredRangeKey((currentRangeKey) =>
                            currentRangeKey === rangeKey ? null : currentRangeKey,
                          );
                        }}
                      >
                        <button
                          type="button"
                          className="weekly-time-scheduler__cell"
                          aria-label={`${accessibleLabel}${
                            marked ? ", block marked for deletion" : ""
                          }`}
                          tabIndex={activeSlot === key ? 0 : -1}
                          data-slot={key}
                          onFocus={() => setActiveSlot(key)}
                          aria-keyshortcuts={
                            marked ? "Delete" : canEdit && selected ? "F2" : undefined
                          }
                          aria-pressed={selected}
                          aria-disabled={readOnly || undefined}
                          disabled={disabled}
                          data-selected={selected ? "true" : "false"}
                          data-marked={marked ? "true" : "false"}
                          title={accessibleLabel}
                          onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) =>
                            beginDrag(event, dayOfWeek, hour, minute)
                          }
                          onKeyDown={(event: ReactKeyboardEvent<HTMLButtonElement>) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              activateCellFromKeyboard(dayOfWeek, hour, minute);
                            }
                          }}
                        >
                          <span className="weekly-time-scheduler__cell-text">
                            {selected ? "Selected" : "Not selected"}
                            {marked ? ", marked for deletion" : ""}
                          </span>
                        </button>

                        {canEdit && isRangeStart ? (
                          <ResizeHandle
                            dayLabel={dayLabel}
                            target={{ edge: "start", range }}
                            visible={hoveredRangeKey === rangeKey}
                            onPointerDown={beginResize}
                            onKeyDown={resizeFromKeyboard}
                          />
                        ) : null}

                        {canEdit && isMoveHandleCell ? (
                          <MoveHandle
                            dayLabel={dayLabel}
                            range={range}
                            visible={hoveredRangeKey === rangeKey}
                            onPointerDown={beginMove}
                            onKeyDown={moveFromKeyboard}
                          />
                        ) : null}

                        {canEdit && isRangeEnd ? (
                          <ResizeHandle
                            dayLabel={dayLabel}
                            target={{ edge: "end", range }}
                            visible={hoveredRangeKey === rangeKey}
                            onPointerDown={beginResize}
                            onKeyDown={resizeFromKeyboard}
                          />
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {canEdit && markedRange && (
        <button
          type="button"
          className="weekly-time-scheduler__delete"
          onClick={deleteMarkedRange}
        >
          Delete selected block
        </button>
      )}
    </div>
  );
}
