import Link from "next/link";
import { FIELDS, ROUTES } from "@/lib/careers/data";
import type { Career } from "@/lib/careers/types";
import { careerPhoto } from "@/lib/careers/photos";

export default function CareerCard({ c, reason, progress }: { c: Career; reason?: string; progress?: number }) {
  const field = FIELDS.find((f) => f.id === c.field)!;
  const route = ROUTES.find((r) => r.id === c.route)!;
  const photo = careerPhoto(c.id, 480, 0.5);
  return (
    <Link prefetch={false} href={`/careers/${c.id}`} className="ccard">
      <div className="ccard-top" style={{ background: field.gradient }}>
        {photo && <img src={photo} alt="" loading="lazy" />}
        <span className="ccard-route">{route.short}</span>
        {c.specialties && c.specialties.length > 0 && <span className="ccard-route ccard-types">{c.specialties.length} types</span>}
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
