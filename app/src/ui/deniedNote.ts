const DENIED = /^(you need|not enough|nothing|no |nobody|only|wait|lie low|recruit at|bring|clear|get the|go to|walk up|finish|buy the)|\b(first|already|cannot|can't|is not|are not|do not|has no|has gone|fully upgraded|needs the|get out)\b/i;

/** True for a screen's note that turns the player down, such as "You need $500" or "Buy the ballpark first". */
export function deniedNote(note: string): boolean {
  return DENIED.test(note);
}
