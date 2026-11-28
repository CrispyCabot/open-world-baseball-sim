/** One line on the ballpark board, picked with its number key or a click. */
export interface BoardOption {
  key: number;
  label: string;
  disabled: boolean;
  /** Marks the one option a screen's other options act on, such as the practice being tuned. */
  selected?: boolean;
}
