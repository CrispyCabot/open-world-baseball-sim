/** One booked game as the Schedule tab lists it. */
export interface ScheduleEntryView {
  id: number;
  /** "Today", "Tomorrow" or "Day 5". */
  day: string;
  time: string;
  kind: 'Scouted' | 'Season' | 'Playoff';
  /** Who you play for and against, as "Harbor City Mudcats vs Bay City Thunder". */
  matchup: string;
  /** What it pays or what rides on it. */
  stakes: string;
  /** True from its start until it is missed. */
  open: boolean;
}
