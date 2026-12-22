import Link from "next/link";
import { safetyKind } from "@/lib/safetyKind";

/** A short, honest line on listings that involve alcohol or real physical risk. Shows nothing on the rest. */
export default function SafetyNote({ title, category, tags = [] }: { title: string; category: string; tags?: string[] }) {
  const kind = safetyKind(title, category, tags);
  if (!kind) return null;
  return (
    <p className="safety-note">
      {kind === "alcohol"
        ? "If alcohol is served, you must be 19 or older to drink in Ontario, and some places are 19+ to get in. Plan your ride home before you go."
        : "This one carries a risk of injury. Go with a qualified instructor or operator, use the right gear, and check conditions and any licence you need first."}{" "}
      <Link href="/guidelines">Safety tips</Link>
    </p>
  );
}
