/** What the ballpark's switch, plot signs and offices did with the player this frame. */
export interface ManagementStep {
  prompt: string;
  /** True when this frame's interact press was used. */
  used: boolean;
}
