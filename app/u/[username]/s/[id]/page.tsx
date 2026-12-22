import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { pageSection } from "@/lib/pages";
import { currentUser, GUEST_ID } from "@/lib/session";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ username: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await pageSection((await params).id, GUEST_ID);
  return s ? { title: `${s.section.title} · ${s.owner.name} · Lively` } : { title: "Lively" };
}

/** The lasting link to one section, whatever the business is called today. */
export default async function Page({ params }: Props) {
  const s = await pageSection((await params).id, (await currentUser())?.id ?? GUEST_ID);
  if (!s) notFound();
  redirect(`/u/${s.owner.username}?section=${s.section.id}`);
}
