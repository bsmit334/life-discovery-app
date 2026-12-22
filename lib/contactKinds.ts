// What people can write to us about. Shared by the form (browser) and the inbox (server).
export const CONTACT_KINDS = {
  copyright: "Copyright: something of mine is on Lively without permission",
  privacy: "Privacy: my information, or a photo of me",
  listing: "Listing: correct or remove my business, place or event",
  safety: "Safety: someone or something on Lively worries me",
  appeal: "Appeal: my post was removed or my account was suspended",
  other: "Something else",
} as const;
export type ContactKind = keyof typeof CONTACT_KINDS;
export const isContactKind = (k: unknown): k is ContactKind => typeof k === "string" && k in CONTACT_KINDS;
