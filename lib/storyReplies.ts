// Writing back to a story. It lands in the ordinary chat with its owner, with a small picture of the story.
import { AppError } from "./errors";
import { sendMessage } from "./messages";
import { seeableStory, storyGuard } from "./stories";

export async function replyToStory(userId: string, storyId: string, input: { text?: unknown }) {
  return storyGuard(async () => {
    const s = await seeableStory(userId, storyId);
    if (s.user_id === userId) throw new AppError(400, "That's your own story.");
    if (!s.may_reply) throw new AppError(403, `${s.username} isn't taking replies on stories.`);
    if (typeof input.text !== "string" || !input.text.trim()) throw new AppError(400, "Write a message first.");
    await sendMessage(userId, s.username, { text: input.text, share: { kind: "story", id: storyId } });
    return { ok: true };
  });
}
