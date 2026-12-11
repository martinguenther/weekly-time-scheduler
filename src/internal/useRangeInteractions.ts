import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import {
  MINUTES_PER_DAY,
  SLOT_MINUTES,
} from "./constants";
import {
  findRangeEnd,
  findRangeStart,
  moveRange,
  moveRangeInDirection,
  resizeRange,
  type ResizeTarget,
  type TimeRange,
} from "./resize";
import type { DayOfWeek } from "../types";

interface ResizePointerInteraction {
  kind: "resize";
  didChange: boolean;
  lastBoundaryMinute: number;
  sourceSet: Set<number>;
  target: ResizeTarget;
}

interface MovePointerInteraction {
  kind: "move";
  didDrag: boolean;
  grabOffsetMinute: number;
  initialPointerMinute: number;
  lastStartMinute: number;
  range: TimeRange;
  sourceSet: Set<number>;
}

type RangePointerInteraction =
  | ResizePointerInteraction
  | MovePointerInteraction;

type PendingFocus =
  | {
      kind: "resize";
      boundaryMinute: number;
      dayOfWeek: DayOfWeek;
      edge: ResizeTarget["edge"];
    }
  | {
      kind: "move";
      dayOfWeek: DayOfWeek;
      startMinute: number;
    };

interface UseRangeInteractionsOptions {
  canEdit: boolean;
  controlledSet: ReadonlySet<number>;
  emitSet: (selectedSet: Set<number>) => void;
  gridRef: { current: HTMLDivElement | null };
  interactionSetRef: { current: Set<number> | null };
  markRange: (range: TimeRange) => void;
  setInteractionSet: (selectedSet: Set<number> | null) => void;
}

function boundaryMinuteAtPointer(
  event: PointerEvent,
  gridElement: HTMLDivElement,
  expectedDay: DayOfWeek,
): number | null {
  const dayCells = [
    ...gridElement.querySelectorAll<HTMLTableCellElement>(
      `[data-time-grid-cell="true"][data-day="${expectedDay}"]`,
    ),
  ];

  if (dayCells.length === 0) {
    return null;
  }

  const firstBounds = dayCells[0]!.getBoundingClientRect();
  const lastBounds = dayCells[dayCells.length - 1]!.getBoundingClientRect();

  if (event.clientX <= firstBounds.left) {
    return 0;
  }

  if (event.clientX >= lastBounds.right) {
    return MINUTES_PER_DAY;
  }

  const pointedCell = dayCells.find(
    (cell) => event.clientX < cell.getBoundingClientRect().right,
  );

  if (!pointedCell) {
    return null;
  }

  const pointedStartMinute = Number(pointedCell.dataset.startMinute);
  const cellBounds = pointedCell.getBoundingClientRect();

  return (
    pointedStartMinute +
    (event.clientX >= cellBounds.left + cellBounds.width / 2 ? SLOT_MINUTES : 0)
  );
}

export function useRangeInteractions({
  canEdit,
  controlledSet,
  emitSet,
  gridRef,
  interactionSetRef,
  markRange,
  setInteractionSet,
}: UseRangeInteractionsOptions) {
  const interactionRef = useRef<RangePointerInteraction | null>(null);
  const pendingFocusRef = useRef<PendingFocus | null>(null);
  const [interactionKind, setInteractionKind] = useState<
    RangePointerInteraction["kind"] | null
  >(null);

  useEffect(() => {
    const pendingFocus = pendingFocusRef.current;

    if (!pendingFocus) {
      return;
    }

    const selector =
      pendingFocus.kind === "resize"
        ? `[data-resize-day="${pendingFocus.dayOfWeek}"]` +
          `[data-resize-edge="${pendingFocus.edge}"]` +
          `[data-boundary-minute="${pendingFocus.boundaryMinute}"]`
        : `[data-move-day="${pendingFocus.dayOfWeek}"]` +
          `[data-range-start-minute="${pendingFocus.startMinute}"]`;
    const handle =
      gridRef.current?.querySelector<HTMLButtonElement>(selector);

    if (handle) {
      handle.focus();
      pendingFocusRef.current = null;
    }
  }, [controlledSet, gridRef]);

  const finishInteraction = useCallback(
    (event: Event) => {
      const interaction = interactionRef.current;

      if (!interaction) {
        return;
      }

      const activatedWithoutDrag =
        interaction.kind === "resize"
          ? !interaction.didChange
          : !interaction.didDrag;

      if (event.type === "pointerup" && activatedWithoutDrag) {
        markRange(
          interaction.kind === "resize"
            ? interaction.target.range
            : interaction.range,
        );
        gridRef.current?.focus({ preventScroll: true });
      }

      interactionRef.current = null;
      interactionSetRef.current = null;
      setInteractionKind(null);
      setInteractionSet(null);
    },
    [gridRef, interactionSetRef, markRange, setInteractionSet],
  );

  useEffect(() => {
    window.addEventListener("pointerup", finishInteraction);
    window.addEventListener("pointercancel", finishInteraction);
    window.addEventListener("blur", finishInteraction);

    return () => {
      window.removeEventListener("pointerup", finishInteraction);
      window.removeEventListener("pointercancel", finishInteraction);
      window.removeEventListener("blur", finishInteraction);
    };
  }, [finishInteraction]);

  const beginResize = useCallback(
    (
      event: ReactPointerEvent<HTMLButtonElement>,
      target: ResizeTarget,
    ) => {
      if (!canEdit || event.button !== 0) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const sourceSet = new Set(controlledSet);

      interactionRef.current = {
        kind: "resize",
        didChange: false,
        lastBoundaryMinute:
          target.edge === "start"
            ? target.range.startMinute
            : target.range.endMinute,
        sourceSet,
        target,
      };
      interactionSetRef.current = sourceSet;
      setInteractionKind("resize");
      setInteractionSet(sourceSet);
    },
    [canEdit, controlledSet, interactionSetRef, setInteractionSet],
  );

  const beginMove = useCallback(
    (
      event: ReactPointerEvent<HTMLButtonElement>,
      range: TimeRange,
    ) => {
      const gridElement = gridRef.current;

      if (!canEdit || event.button !== 0 || !gridElement) {
        return;
      }

      const pointerMinute = boundaryMinuteAtPointer(
        event.nativeEvent,
        gridElement,
        range.dayOfWeek,
      );

      if (pointerMinute === null) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const sourceSet = new Set(controlledSet);

      interactionRef.current = {
        kind: "move",
        didDrag: false,
        grabOffsetMinute: pointerMinute - range.startMinute,
        initialPointerMinute: pointerMinute,
        lastStartMinute: range.startMinute,
        range,
        sourceSet,
      };
      interactionSetRef.current = sourceSet;
      setInteractionKind("move");
      setInteractionSet(sourceSet);
    },
    [canEdit, controlledSet, gridRef, interactionSetRef, setInteractionSet],
  );

  const resizeFromKeyboard = useCallback(
    (
      event: ReactKeyboardEvent<HTMLButtonElement>,
      target: ResizeTarget,
    ) => {
      if (!canEdit || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const direction = event.key === "ArrowLeft" ? -1 : 1;
      const currentBoundary =
        target.edge === "start"
          ? target.range.startMinute
          : target.range.endMinute;
      const { boundaryMinute, selectedSet } = resizeRange(
        controlledSet,
        target,
        currentBoundary + direction * SLOT_MINUTES,
      );

      if (boundaryMinute === currentBoundary) {
        return;
      }

      const focusedBoundaryMinute =
        target.edge === "start"
          ? findRangeStart(
              selectedSet,
              target.range.dayOfWeek,
              boundaryMinute,
            )
          : findRangeEnd(
              selectedSet,
              target.range.dayOfWeek,
              boundaryMinute - SLOT_MINUTES,
            );

      pendingFocusRef.current = {
        kind: "resize",
        boundaryMinute: focusedBoundaryMinute,
        dayOfWeek: target.range.dayOfWeek,
        edge: target.edge,
      };
      emitSet(selectedSet);
    },
    [canEdit, controlledSet, emitSet],
  );

  const moveFromKeyboard = useCallback(
    (
      event: ReactKeyboardEvent<HTMLButtonElement>,
      range: TimeRange,
    ) => {
      if (!canEdit || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const direction = event.key === "ArrowLeft" ? -1 : 1;
      const result = moveRangeInDirection(controlledSet, range, direction);

      if (result.status !== "moved") {
        return;
      }

      pendingFocusRef.current = {
        kind: "move",
        dayOfWeek: range.dayOfWeek,
        startMinute: result.startMinute,
      };
      emitSet(result.selectedSet);
    },
    [canEdit, controlledSet, emitSet],
  );

  const updatePointerInteraction = useCallback(
    (event: PointerEvent) => {
      const interaction = interactionRef.current;
      const gridElement = gridRef.current;

      if (!interaction || !gridElement) {
        return;
      }

      event.preventDefault();

      const pointerMinute = boundaryMinuteAtPointer(
        event,
        gridElement,
        interaction.kind === "resize"
          ? interaction.target.range.dayOfWeek
          : interaction.range.dayOfWeek,
      );

      if (pointerMinute === null) {
        return;
      }

      if (interaction.kind === "resize") {
        const { boundaryMinute, selectedSet } = resizeRange(
          interaction.sourceSet,
          interaction.target,
          pointerMinute,
        );

        if (boundaryMinute === interaction.lastBoundaryMinute) {
          return;
        }

        interactionRef.current = {
          ...interaction,
          didChange: true,
          lastBoundaryMinute: boundaryMinute,
        };
        interactionSetRef.current = selectedSet;
        setInteractionSet(selectedSet);
        emitSet(selectedSet);
        return;
      }

      const didDrag =
        interaction.didDrag ||
        pointerMinute !== interaction.initialPointerMinute;
      const result = moveRange(
        interaction.sourceSet,
        interaction.range,
        pointerMinute - interaction.grabOffsetMinute,
      );

      if (result.status === "rejected") {
        interactionRef.current = { ...interaction, didDrag };
        return;
      }

      if (result.startMinute === interaction.lastStartMinute) {
        if (didDrag !== interaction.didDrag) {
          interactionRef.current = { ...interaction, didDrag };
        }
        return;
      }

      interactionRef.current = {
        ...interaction,
        didDrag,
        lastStartMinute: result.startMinute,
      };
      interactionSetRef.current = result.selectedSet;
      setInteractionSet(result.selectedSet);
      emitSet(result.selectedSet);
    },
    [emitSet, gridRef, interactionSetRef, setInteractionSet],
  );

  useEffect(() => {
    window.addEventListener("pointermove", updatePointerInteraction, {
      passive: false,
    });

    return () => {
      window.removeEventListener("pointermove", updatePointerInteraction);
    };
  }, [updatePointerInteraction]);

  return {
    beginMove,
    beginResize,
    isMoving: interactionKind === "move",
    isResizing: interactionKind === "resize",
    moveFromKeyboard,
    resizeFromKeyboard,
  };
}
