import { MakerPage } from "@/components/stories/StoryPages";
import { photoSrc } from "@/lib/albums";
import { templateById } from "@/lib/storyTemplates";
import { requirePageUser } from "@/lib/session";
import { storageMode } from "@/lib/storage";
import { storySource } from "@/lib/stories";

export const dynamic = "force-dynamic";

/** Make a story: from scratch, or from a post (?post=), a story that mentions you (?story=) some words (?text=),
 *  or your own Life Board photos: one (?photo=), an album to pick from (?album=), or a template with photos in it (?t=&photos=). */
export default async function Page({ searchParams }: { searchParams: Promise<{ post?: string; story?: string; text?: string; photo?: string; album?: string; t?: string; photos?: string }> }) {
  const sp = await searchParams;
  const u = await requirePageUser({ next: sp.post ? `/stories/new?post=${encodeURIComponent(sp.post)}` : "/stories/new" });
  const from = sp.post || sp.story ? await storySource(u.id, sp) : null;
  const credit = from?.credit ? [{ kind: "text", text: `@${from.credit}`, font: "modern", color: "#ffffff", box: false, scale: 0.7 }] : [];
  const start = from ? { url: from.url, kind: from.kind, stickers: [...from.stickers, ...credit] } : sp.post || sp.story ? { problem: "That can't be shared to a story. It may be gone, or private to the person who posted it." } : typeof sp.text === "string" && sp.text ? { text: sp.text }
    : typeof sp.photo === "string" && /^[\w-]{1,60}$/.test(sp.photo) ? { url: photoSrc(sp.photo, "full"), kind: "image" as const, own: true }
    : typeof sp.album === "string" ? { album: sp.album }
    : templateById(sp.t) ? { template: sp.t, photos: typeof sp.photos === "string" ? sp.photos.split(",").slice(0, 9) : [] } : undefined;
  return <main style={{ minHeight: "100dvh", background: "#000" }}><MakerPage uploads={storageMode() !== "off"} start={start} /></main>;
}
