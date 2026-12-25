// Pages you just left are kept for a few minutes, so going back is instant (components/going.ts). A page kept from
// before you saved, liked or changed something would show the old state, so every change says so here first.
let dirty = false;
/** You changed something: pages kept in this browser are out of date. */
export const changedSomething = () => { dirty = true; };
export const hasChanged = () => dirty;
export const caughtUp = () => { dirty = false; };
