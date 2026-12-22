// Who may comment on a post, and why someone reports a comment. Shared by the browser and the server.
export const COMMENTS_FROM = {
  everyone: "Everyone",
  followers: "People who follow you",
  friends: "Friends (you follow each other)",
  off: "Nobody: comments are off",
} as const;
export type CommentsFrom = keyof typeof COMMENTS_FROM;

export const COMMENT_REPORT_KINDS = {
  abuse: "Threats, hate or harassment",
  sexual: "Sexual or about sexual violence",
  private: "Shares someone's private information",
  spam: "Spam or a scam",
  other: "Something else",
} as const;
export type CommentReportKind = keyof typeof COMMENT_REPORT_KINDS;
