import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AlbumPhoto } from "@/lib/albums";
import { fileName, savablePhotos, uploaderOf, zip } from "@/lib/savePhotos";

const file = (u: string, n = "a") => `https://abc.supabase.co/storage/v1/object/public/media/u/${u}/${n.repeat(24)}.jpg`;
const photo = (id: string, more: Partial<AlbumPhoto> = {}): AlbumPhoto => ({ id, section: "", caption: "", takenOn: "2026-07-04", w: 1, h: 1, shared: true, mine: true, createdAt: "2026-07-05T00:00:00Z", ...more });
const people = [{ id: "u_me", name: "Me Myself" }, { id: "u_sam", name: "Sam Lee" }];

describe("saving photos from a board", () => {
  it("keeps what the people on the board added, and stock photos last", () => {
    const { photos, left } = savablePhotos([photo("p1"), photo("p2", { mine: false, by: "Sam Lee" })], [
      { id: "s", url: "https://images.unsplash.com/photo-123-abc?w=700&q=50", name: "Skating" },
      { id: "c1", url: file("u_me"), name: "" }, { id: "c2", url: file("u_sam", "b"), name: "Dock" }, { id: "none", url: null, name: "" },
    ], people, "u_me");
    expect(photos.map((p) => [p.id, p.by, !!p.stock])).toEqual([["p1", "", false], ["p2", "Sam", false], ["c1", "", false], ["c2", "Sam", false], ["s", "", true]]);
    expect(photos[4].url).toContain("w=1600");
    expect(left).toBe(0);
  });
  it("leaves out strangers' posts, business photos and look-alike addresses, and shows a photo once", () => {
    const { photos, left } = savablePhotos([], [
      { id: "a", url: file("u_stranger"), name: "" }, { id: "b", url: "https://cafe.example/og.jpg", name: "" },
      { id: "c", url: `https://evil.example/storage/v1/object/public/media/u/u_me/${"a".repeat(24)}.jpg`, name: "" },
      { id: "d", url: file("u_me"), name: "" }, { id: "e", url: file("u_me"), name: "" },
    ], people, "u_me");
    expect(photos.map((p) => p.id)).toEqual(["d"]);
    expect(left).toBe(3);
    expect(uploaderOf(`/api/media/u/u_me/${"c".repeat(24)}.png`)).toBe("u_me");
  });
  it("names files so they sort by day and never clash", () => {
    const used = new Set<string>();
    expect(fileName({ name: "Café / dock?", day: "2026-07-04" }, "image/jpeg", used)).toBe("2026-07-04 Café dock.jpg");
    expect(fileName({ name: "Café dock", day: "2026-07-04" }, "image/jpeg", used)).toBe("2026-07-04 Café dock (2).jpg");
    expect(fileName({ name: "" }, "image/webp", used)).toBe("Photo.webp");
  });
  it("makes a zip other programs can open", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zip-")), f = path.join(dir, "a.zip");
    const files = [{ name: "Café.jpg", data: new Uint8Array([1, 2, 3, 250]) }, { name: "b.jpg", data: new Uint8Array(5000).fill(7) }];
    fs.writeFileSync(f, Buffer.concat(zip(files, "2026-12-25")));
    const out = execFileSync("python3", ["-I", "-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),[(i.filename,i.file_size,i.date_time[:3]) for i in z.infolist()])", f], { encoding: "utf8" });
    expect(out.trim()).toBe("None [('Café.jpg', 4, (2026, 12, 25)), ('b.jpg', 5000, (2026, 12, 25))]");
    fs.rmSync(dir, { recursive: true });
  });
});
