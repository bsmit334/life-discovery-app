import Link from "next/link";
import { FIELDS, ROUTES } from "@/lib/careers/data";
import type { Career } from "@/lib/careers/types";

export default function CareerCard({ c, reason, progress }: { c: Career; reason?: string; progress?: number }) {
  const field = FIELDS.find((f) => f.id === c.field)!;
  const route = ROUTES.find((r) => r.id === c.route)!;
  return (
    <Link href={`/careers/${c.id}`} className="ccard">
      <div className="ccard-top" style={{ background: field.gradient }}>
        <span className="ccard-emoji" aria-hidden>{c.emoji}</span>
        <span className="ccard-route">{route.emoji} {route.short}</span>
      </div>
      <div className="ccard-body">
        <b>{c.title}</b>
        <span className="muted small">{c.oneLiner}</span>
        {reason && <span className="ccard-why">{reason}</span>}
        {progress !== undefined && (
          <span className="cprog" aria-label={`${progress}% done`}><span style={{ width: `${progress}%` }} /></span>
        )}
      </div>
    </Link>
  );
}
