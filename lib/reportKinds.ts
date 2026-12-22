// Why someone reports a post. Copyright and privacy reports go first in the admin queue.
export const REPORT_KINDS = {
  copyright: "It's my video, photo or music, used without permission",
  privacy: "It shows me (or my child) and I didn't agree",
  clip: "Reposted clip, meme page or brainrot",
  fake: "Fake account, or pretending to be someone",
  wrong: "Wrong or unsafe how-to, like bad form that could hurt someone",
  unsafe: "Dangerous, hateful or harassing",
  spam: "Spam, scam or an undisclosed ad",
  other: "Something else",
} as const;
export type ReportKind = keyof typeof REPORT_KINDS;
