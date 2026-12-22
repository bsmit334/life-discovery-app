// When the phone top bar shows. Kept apart from the component so the rules can be tested.

/** top: resting above the page. away: slid off screen. float: back over the content after scrolling up. */
export interface BarState {
  look: "top" | "away" | "float";
  y: number;
  /** Where the current direction of scrolling started. */
  turn: number;
}

/** This close to the start of the page, the bar just rests above it. */
export const AT_TOP = 8;
/** Going down, the bar stays until its own height has scrolled past. */
export const HIDE_AFTER = 60;
/** How far a finger has to travel one way before the bar reacts, so small wobbles do nothing. */
export const TRAVEL = 12;

export function nextBar(s: BarState, rawY: number, maxY: number): BarState {
  // iPhones bounce past both ends of the page: that isn't scrolling.
  const y = Math.min(Math.max(0, rawY), Math.max(0, maxY));
  if (y <= AT_TOP) return { look: "top", y, turn: y };
  const down = y > s.y;
  const wasDown = s.y > s.turn;
  const turn = y !== s.y && down !== wasDown ? s.y : s.turn;
  let look = s.look;
  if (y - turn > TRAVEL && y > HIDE_AFTER) look = "away";
  else if (turn - y > TRAVEL) look = "float";
  // Opened part way down (going back to a page): the bar is over content, so it floats.
  else if (look === "top" && y > HIDE_AFTER) look = "float";
  return { look, y, turn };
}
