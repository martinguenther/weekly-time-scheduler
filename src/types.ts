export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface WeeklyTimeWindow {
  /** ISO-style day number: Monday = 1, Sunday = 7. */
  dayOfWeek: DayOfWeek;
  /** Inclusive minutes after local midnight. */
  startMinute: number;
  /** Exclusive minutes after local midnight; 1440 is valid. */
  endMinute: number;
}
