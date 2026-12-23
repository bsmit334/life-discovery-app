import { describe, expect, it } from "vitest";
import { withoutPlace } from "@/lib/videoPrivacy";

const te = new TextEncoder();
const join = (...xs: Uint8Array[]) => new Uint8Array(xs.flatMap((x) => [...x]));
function box(type: string, ...inside: Uint8Array[]) {
  const body = join(...inside), out = new Uint8Array(8 + body.length);
  new DataView(out.buffer).setUint32(0, out.length);
  out.set(te.encode(type), 4);
  out.set(body, 8);
  return out;
}
const PLACE = "+10.0000+020.0000/";
const say = (s: string) => te.encode(s);
const read = async (f: Blob) => new TextDecoder("latin1").decode(await f.arrayBuffer());

describe("videos go up without where they were filmed", () => {
  const film = box("mdat", say("picture and sound"));
  const track = box("trak", box("tkhd", say("size")), box("udta", say(PLACE)), box("mdia", say("how to play it")));
  const index = box("moov", box("mvhd", say("length")), track, box("meta", say(`location ${PLACE}`)), box("udta", say(PLACE)));

  it.each([["index last, like an iPhone", [film, index]], ["index first", [index, film]]])("%s", async (_, order) => {
    const file = new File([box("ftyp", say("qt  ")), ...order, box("uuid", say(PLACE))] as BlobPart[], "a.mov", { type: "video/quicktime" });
    const got = await withoutPlace(file), text = await read(got);
    expect(text).not.toContain(PLACE);
    // Same length, so the places the index points to in the file still hold.
    expect(got.size).toBe(file.size);
    expect(got.type).toBe("video/quicktime");
    for (const kept of ["picture and sound", "how to play it", "size", "length"]) expect(text).toContain(kept);
  });

  it("refuses a file it can't read, rather than sending it as it is", async () => {
    await expect(withoutPlace(new File(["not a video at all"], "a.mp4", { type: "video/mp4" }))).rejects.toThrow();
  });
});
