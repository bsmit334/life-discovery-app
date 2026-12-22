import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { getPreferences, listBoard, recordFeedback, signup, getFeed, resetLearning } from "@/lib/services";

describe("feedback persistence", () => {
  beforeEach(freshDB);

  it("persists feedback to disk and updates learned weights", async () => {
    const u = await signup({ email: "a@test.dev", name: "A", password: "test-pass-1" });
    await recordFeedback(u.id, "act_001", "interested");
    const rows = await (await db()).query("select * from feedback");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ user_id: u.id, activity_id: "act_001", action: "interested" });
    expect((await getPreferences(u.id)).learned["cat:food"]).toBeGreaterThan(0);
  });

  it("Want to Try saves to the life board", async () => {
    const u = await signup({ email: "b@test.dev", name: "B", password: "test-pass-1" });
    await recordFeedback(u.id, "act_001", "want_to_try");
    const board = await listBoard(u.id);
    expect(board).toHaveLength(1);
    expect(board[0]).toMatchObject({ activityId: "act_001", state: "want_to_try", isPrivate: true });
  });

  it("Not for Me removes the item from the feed", async () => {
    const u = await signup({ email: "c@test.dev", name: "C", password: "test-pass-1" });
    expect((await getFeed(u.id)).some((r) => r.activity.id === "act_010")).toBe(true);
    await recordFeedback(u.id, "act_010", "not_for_me");
    expect((await getFeed(u.id)).some((r) => r.activity.id === "act_010")).toBe(false);
  });

  it("rejects unknown actions and unpublished activities", async () => {
    const u = await signup({ email: "d@test.dev", name: "D", password: "test-pass-1" });
    await expect(recordFeedback(u.id, "act_001", "love_it" as never)).rejects.toThrow();
    await expect(recordFeedback(u.id, "act_nope", "interested")).rejects.toThrow(/not found/);
  });

  it("reset clears learned signals but keeps explicit answers", async () => {
    const u = await signup({ email: "e@test.dev", name: "E", password: "test-pass-1" });
    await recordFeedback(u.id, "act_001", "want_to_try");
    await resetLearning(u.id);
    expect((await getPreferences(u.id)).learned).toEqual({});
    expect(await (await db()).query("select 1 from feedback where user_id = $1", [u.id])).toHaveLength(0);
  });
});
