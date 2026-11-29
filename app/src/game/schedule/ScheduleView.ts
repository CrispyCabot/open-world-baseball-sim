import type { ScheduleEntryView } from './ScheduleEntryView.js';

/** The Schedule tab and the HUD's game reminder. */
export interface ScheduleView {
  entries: ScheduleEntryView[];
  /** "Game at 7:00 PM" a few hours before the next game, "Game on now: walk onto the field" once it is open, else null. */
  reminder: string | null;
  /** What happens to a game left unplayed, for the tab's note. */
  note: string;
}
