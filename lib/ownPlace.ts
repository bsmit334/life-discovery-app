// A place somebody types in themselves: any address, with a unit number and how to get in. No database
// here, so the browser can use it too. Each feature that saves one decides who may see it.
/** A spot people typed in themselves. */
export interface OwnSpot { title: string; address: string; unit: string; detail: string; home: boolean }
export const NO_SPOT: OwnSpot = { title: "", address: "", unit: "", detail: "", home: false };
/** "12 King St, Unit 4B". Leaves "Apt 4B" and "#4" as they were typed. */
export const withUnit = (address: string, unit: string) => (unit ? `${address}, ${/^(unit|apt|apartment|suite|ste|room|rm|floor|penthouse|ph|basement|#)/i.test(unit) ? unit : `Unit ${unit}`}` : address);
/** "12 King St" reads as an address, "Sam's place" as a name. */
export const looksLikeAddress = (s: string) => /^\d+[a-z]?([-/]\d+)?\s+\S/i.test(s.trim()) && /[a-z]{2}/i.test(s);
/** A first guess at whether a typed-in spot is where someone lives. The person can change it. */
export const looksLikeHome = (s: string) => /\b(my|our|home|house|place|apartment|apt|condo|dorm|residence|basement)\b|['’]s$/i.test(s.trim());
/** Splits what someone typed in the search box into a name or an address. */
export const spotFrom = (typed: string): OwnSpot => (looksLikeAddress(typed) ? { ...NO_SPOT, address: typed, home: true } : { ...NO_SPOT, title: typed, home: looksLikeHome(typed) });
