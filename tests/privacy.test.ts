import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import {
  addReflection, adminOverview, adminSetStatus, deleteBoardItem, deleteMyAccount, exportMyData, getActivity, getFeed,
  listBoard, listReflections, login, recordFeedback, saveToBoard, signup, submitActivity, updateBoardItem, userFromSession,
} from "@/lib/services";

describe("board privacy and authorization", () => {
  beforeEach(freshDB);
  const two = async () => [
    await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" }),
    await signup({ email: "bob@test.dev", name: "Bob", password: "test-pass-1" }),
  ];

  it("users only ever see their own board", async () => {
    const [alice, bob] = await two();
    await saveToBoard(alice.id, "act_001");
    expect(await listBoard(alice.id)).toHaveLength(1);
    expect(await listBoard(bob.id)).toHaveLength(0);
  });

  it("another user cannot edit, delete or reflect on someone else's board item", async () => {
    const [alice, bob] = await two();
    const item = await saveToBoard(alice.id, "act_001");
    await expect(updateBoardItem(bob.id, item.id, { notes: "hacked" })).rejects.toThrow(/not found/);
    await expect(deleteBoardItem(bob.id, item.id)).rejects.toThrow(/not found/);
    await expect(addReflection(bob.id, { boardItemId: item.id, enjoyment: 5, wouldDoAgain: true, text: "" })).rejects.toThrow(/not found/);
    expect((await listBoard(alice.id))[0].notes).toBe("");
  });

  it("reflections and exports are scoped to the owner", async () => {
    const [alice, bob] = await two();
    const item = await saveToBoard(alice.id, "act_001");
    await addReflection(alice.id, { boardItemId: item.id, enjoyment: 4, wouldDoAgain: true, text: "private thoughts" });
    expect(await listReflections(bob.id)).toHaveLength(0);
    const exp = await exportMyData(bob.id);
    expect(JSON.stringify(exp)).not.toContain("private thoughts");
    expect((await exportMyData(alice.id)).reflections).toHaveLength(1);
  });

  it("feedback from one user does not affect another user's feed", async () => {
    const [alice, bob] = await two();
    const before = (await getFeed(bob.id)).map((r) => r.activity.id);
    await recordFeedback(alice.id, "act_001", "not_for_me");
    await recordFeedback(alice.id, "act_002", "want_to_try");
    expect((await getFeed(bob.id)).map((r) => r.activity.id)).toEqual(before);
  });

  it("deleting an account removes all of that user's data", async () => {
    const [alice, bob] = await two();
    await saveToBoard(alice.id, "act_001");
    await saveToBoard(bob.id, "act_001");
    await recordFeedback(alice.id, "act_002", "interested");
    await deleteMyAccount(alice.id);
    const d = await db();
    for (const t of ["sessions", "preferences", "feedback", "board_items", "reflections", "reports"]) {
      expect(await d.query(`select 1 from ${t} where user_id = $1`, [alice.id])).toHaveLength(0);
    }
    expect(await d.query("select 1 from users where id = $1", [alice.id])).toHaveLength(0);
    expect(await listBoard(bob.id)).toHaveLength(1);
  });

  it("sessions: wrong password fails, valid token resolves, garbage token doesn't", async () => {
    await two();
    await expect(login("alice@test.dev", "wrong-pass")).rejects.toThrow(/incorrect/);
    const { token } = await login("alice@test.dev", "test-pass-1");
    expect((await userFromSession(token))?.email).toBe("alice@test.dev");
    expect(await userFromSession("nope")).toBeNull();
  });

  it("only admins can curate; submissions stay hidden until approved", async () => {
    const [alice, bob] = await two();
    await expect(adminOverview(alice.id)).rejects.toThrow(/Admins only/);
    const sub = await submitActivity(alice.id, {
      businessName: "Test Studio", contactEmail: "s@test.dev", title: "Test class", summary: "A class",
      category: "creative", costText: "$10", timeText: "1h", location: "London", rightsConfirmed: true,
    });
    expect(sub.status).toBe("pending");
    expect(await getActivity(sub.id, bob.id)).toBeNull();
    expect(await getActivity(sub.id, alice.id)).not.toBeNull(); // submitter can preview
    expect((await getFeed(bob.id)).some((r) => r.activity.id === sub.id)).toBe(false);
    await expect(adminSetStatus(alice.id, sub.id, "published")).rejects.toThrow(/Admins only/);
    await adminSetStatus("usr_admin", sub.id, "published");
    expect((await getFeed(bob.id)).some((r) => r.activity.id === sub.id)).toBe(true);
  });

  it("business submissions require a rights confirmation", async () => {
    const [alice] = await two();
    await expect(submitActivity(alice.id, {
        businessName: "X", contactEmail: "x@test.dev", title: "T", summary: "S", category: "food",
        costText: "", timeText: "", location: "", rightsConfirmed: false,
      }),
    ).rejects.toThrow(/permission/);
  });

  it("flags distress language so the UI can show support resources", async () => {
    const [alice] = await two();
    expect((await addReflection(alice.id, { enjoyment: 2, wouldDoAgain: false, text: "honestly I feel hopeless lately" })).showSupport).toBe(true);
    expect((await addReflection(alice.id, { enjoyment: 4, wouldDoAgain: true, text: "fun night" })).showSupport).toBe(false);
  });
});
