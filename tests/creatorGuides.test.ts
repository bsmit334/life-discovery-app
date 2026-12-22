import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { listBoard, signup } from "@/lib/services";
import { updateProfile } from "@/lib/social";
import { createGuide, deleteGuide, getGuide, guidesBy, guidesWithPlace, guideStats, saveGuide, updateGuide } from "@/lib/creatorGuides";
import { recordPageVisit } from "@/lib/creators";
import { area, caption, frameCount, hashtags } from "@/lib/guideKit";
import { db } from "@/lib/db";
import { listBoards } from "@/lib/boards";

async function places(n: number): Promise<string[]> {
  return (await (await db()).query("select id from activities where status = 'published' and id like 'ldn_%' order by id limit $1", [n])).map((r) => r.id);
}

describe("creator guides", () => {
  beforeEach(freshDB);

  it("only creators make guides; drafts are private, published guides are public", async () => {
    const c = await signup({ email: "c@test.dev", name: "Cee", password: "test-pass-1" });
    const v = await signup({ email: "v@test.dev", name: "Vee", password: "test-pass-1" });
    const ids = await places(3);
    await expect(createGuide(c.id, { title: "Mine", stops: [] })).rejects.toThrow(/Creator accounts/);
    await updateProfile(c.id, { accountType: "creator", username: "cee" });
    await expect(createGuide(c.id, { title: "" })).rejects.toThrow(/title/);
    await expect(createGuide(c.id, { title: "X", stops: [{ activityId: "nope" }] })).rejects.toThrow(/isn't on Lively/);
    await expect(createGuide(c.id, { title: "X", stops: [{ activityId: ids[0], photoPath: `u/${v.id}/abc.jpg` }] })).rejects.toThrow(/photos you uploaded/);

    const g = await createGuide(c.id, { title: "Three good spots", intro: "Hi", kind: "day", stops: ids.map((activityId, i) => ({ activityId, note: `Stop ${i}`, time: `${10 + i}:00` })) });
    expect(g.status).toBe("draft");
    expect(g.stops.map((s) => s.activityId)).toEqual(ids);
    expect(g.city).toBe("london");
    expect(await getGuide(g.id, v.id)).toBeNull();
    expect(await getGuide(g.id, null)).toBeNull();
    expect((await guidesBy(c.id, v.id))).toHaveLength(0);

    await updateGuide(c.id, g.id, { status: "published", stops: [...ids].reverse().map((activityId) => ({ activityId })) });
    const pub = (await getGuide(g.id, null))!;
    expect(pub.status).toBe("published");
    expect(pub.stops[0].activityId).toBe(ids[2]);
    expect(pub.kind).toBe("day");
    expect((await guidesWithPlace(ids[1])).map((x) => x.id)).toEqual([g.id]);
    await expect(updateGuide(v.id, g.id, { title: "hijack" })).rejects.toThrow();

    // switching back to a personal account hides the guide
    await updateProfile(c.id, { accountType: "person" });
    expect(await getGuide(g.id, null)).toBeNull();
    await updateProfile(c.id, { accountType: "creator" });
    await deleteGuide(c.id, g.id);
    expect(await getGuide(g.id, c.id)).toBeNull();
  });

  it("saving a guide puts every stop on the Life Board and counts a save, never who", async () => {
    const c = await signup({ email: "c@test.dev", name: "Cee", password: "test-pass-1" });
    const v = await signup({ email: "v@test.dev", name: "Vee", password: "test-pass-1" });
    await updateProfile(c.id, { accountType: "creator", username: "cee" });
    const ids = await places(4);
    const g = await createGuide(c.id, { title: "Four spots", stops: ids.map((activityId) => ({ activityId })) });
    await updateGuide(c.id, g.id, { status: "published" });
    const r = await saveGuide(v.id, g.id);
    expect(r.saved).toBe(4);
    const { boards } = await listBoards(v.id);
    expect(boards.find((b) => b.id === r.boardId)?.name).toBe("Four spots");
    await saveGuide(v.id, g.id); // twice is harmless
    const board = await listBoard(v.id);
    expect(ids.every((id) => board.some((b) => b.activityId === id))).toBe(true);
    expect(board.filter((b) => ids.includes(b.activityId!))).toHaveLength(4);
    await recordPageVisit("guide", g.id, c.id, null);
    await recordPageVisit("guide", g.id, c.id, v.id);
    const [s] = await guideStats(c.id);
    expect(s).toMatchObject({ id: g.id, saves: 1, visits30: 2, stops: 4 });
    expect(JSON.stringify(s)).not.toContain(v.id);
  });

  it("writes a caption from the guide's facts, with #ad first on paid guides", () => {
    const g = {
      id: "gd_1", title: "Cheap eats", intro: "Under $15 each.", kind: "list" as const, city: "london" as const, sponsored: true,
      author: { username: "cee", name: "Cee" },
      stops: [
        { title: "Ramen Place", note: "Get the spicy miso. Go early.", time: "", address: "123 Dundas St, London, ON", category: "food", costText: "$" },
        { title: "Park", note: "", time: "", category: "movement", costText: "Free" },
      ],
    };
    const text = caption(g, "https://x.test/g/gd_1");
    expect(text.startsWith("#ad")).toBe(true);
    expect(text).toContain("1. Ramen Place (123 Dundas St) - Get the spicy miso.");
    expect(text).toContain("2. Park");
    expect(text).toContain("https://x.test/g/gd_1");
    expect(hashtags(g)).toContain("#ldnonteats");
    expect(area("A, B")).toBe("A");
    expect(frameCount(g)).toBe(4);
  });
});
