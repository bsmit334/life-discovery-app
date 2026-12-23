import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { adminAccounts } from "@/lib/accountReview";
import { creatorStudio } from "@/lib/creators";
import { sendMessage } from "@/lib/messages";
import { fillsScreen, pictureOf } from "@/lib/postMedia";
import { searchEverything } from "@/lib/searchAll";
import { signup } from "@/lib/services";

describe("a post's picture", () => {
  it("is the photo, or the video's still, and never the video file", () => {
    expect(pictureOf({ mediaKind: "image", mediaUrl: "a.jpg" })).toBe("a.jpg");
    expect(pictureOf({ mediaKind: "video", mediaUrl: "a.mp4", slides: [{ kind: "video", url: "a.mp4", poster: "a.jpg" }] })).toBe("a.jpg");
    expect(pictureOf({ mediaKind: "video", mediaUrl: "a.mp4" })).toBeUndefined();
  });
  it("fills the screen in Reels only when it was made for that", () => {
    expect([undefined, "9:16", "4:5", "1:1", "16:9"].map(fillsScreen)).toEqual([true, true, false, false, false]);
  });
});

describe("a video without opening the video", () => {
  beforeEach(freshDB);

  it("shows its still in search, chats, the studio and the curators' list, and nothing when it has none", async () => {
    const join = async (name: string) => (await signup({ email: `${name}@test.dev`, name, password: "test-pass-1" })) as unknown as { id: string; username: string };
    const [me, ann] = [await join("mia"), await join("ann")];
    const d = await db();
    const add = (id: string, slides: unknown) => d.query("insert into posts (id, user_id, media_kind, media_url, caption, topic, slides) values ($1,$2,'video','https://x.test/v.mp4','kayaking wobble','outdoors',$3::jsonb)", [id, ann.id, JSON.stringify(slides)]);
    await add("p_still", [{ kind: "video", url: "https://x.test/v.mp4", poster: "https://x.test/still.jpg" }]);
    await add("p_old", []);

    await d.query("update users set role = 'admin' where id = $1", [me.id]);
    const [waiting] = await adminAccounts(me.id);
    expect(waiting.posts.map((p) => p.slide.poster).sort()).toEqual(["https://x.test/still.jpg", undefined]);
    await d.query("update users set review_status = 'ok' where id = $1", [ann.id]);

    const hits = (await searchEverything("kayaking wobble", { id: me.id, guest: false } as never, "london")).flatMap((g) => g.hits);
    expect(hits.find((h) => h.key === "post:p_still")?.image).toBe("https://x.test/still.jpg");
    expect(hits.find((h) => h.key === "post:p_old")?.image).toBeUndefined();

    const card = async (id: string) => (await sendMessage(me.id, ann.username, { text: "", share: { kind: "post", id } } as never)).share?.image;
    expect(await card("p_still")).toBe("https://x.test/still.jpg");
    expect(await card("p_old")).toBeUndefined();

    const mine = (await creatorStudio(ann.id)).posts;
    expect(mine.find((p) => p.id === "p_still")?.slide.poster).toBe("https://x.test/still.jpg");
  });
});
