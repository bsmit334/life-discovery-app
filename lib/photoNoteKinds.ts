// Shared by the server and the browser.
export const NOTE_MAX = 1000;
/** `by`: the first name of whoever wrote it, when it wasn't you. */
export interface PhotoNote { text: string; by?: string }
/** SQL: a board's new look, keeping the notes already on it. Saving a look never carries them (lib/photoNotes.ts). */
export const keepNotes = (next: string, was: string) => `${next} || case when ${was}->'notes' is null then '{}'::jsonb else jsonb_build_object('notes', ${was}->'notes') end`;
