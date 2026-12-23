import Link from "next/link";
import { TERMS_VERSION } from "@/lib/trust";

export const contactEmail = () => process.env.CONTACT_EMAIL || "";
export const operatorName = () => process.env.OPERATOR_NAME || "the Lively pilot team";

export function Contact() {
  const email = contactEmail();
  return <><Link href="/contact">our contact form</Link>{email && <> or <a href={`mailto:${email}`}>{email}</a></>}</>;
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link href="/">Lively</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/terms">Terms</Link>
      <Link href="/guidelines">Guidelines</Link>
      <Link href="/contact">Contact</Link>
      <Link href="/creators">For creators</Link>
      <span className="muted">A pilot in London and Toronto</span>
    </footer>
  );
}

export default function LegalPage({ title, children, plain }: { title: string; children: React.ReactNode; plain?: boolean }) {
  const updated = new Date(`${TERMS_VERSION.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
  return (
    <main className="legal">
      <header className="legal-top">
        <Link href="/" aria-label="Lively home"><img src="/brand/lively-logo.png" alt="Lively" /></Link>
      </header>
      <article className="narrow">
        <h1>{title}</h1>
        {!plain && <p className="muted small">Last updated {updated}</p>}
        {!plain && <p className="notice">
          <b style={{ color: "var(--ink)" }}>Draft for the pilot.</b> This is a plain-language draft written for the pilot in London and Toronto, Ontario, and has not yet been reviewed by a lawyer. It will be updated before a wider launch.
        </p>}
        {children}
      </article>
      <SiteFooter />
    </main>
  );
}
