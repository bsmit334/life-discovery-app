import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import LegalPage, { contactEmail } from "@/components/LegalPage";
import { isContactKind } from "@/lib/contactKinds";
import { siteUrl } from "@/lib/siteUrl";
import { currentUser } from "@/lib/session";

export const metadata = { title: "Contact and complaints · Lively", description: "Ask us to remove or correct something, make a privacy request, or raise a safety concern." };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ about?: string; page?: string }> }) {
  const [{ about, page }, u] = await Promise.all([searchParams, currentUser()]);
  const email = contactEmail();
  return (
    <LegalPage title="Contact and complaints" plain>
      <p>Use this form to have something removed or corrected, ask about your information, raise a concern or appeal a decision. You don&apos;t need an account.</p>
      <p className="notice"><b style={{ color: "var(--ink)" }}>In danger right now?</b> Call 911. We don&apos;t watch this form around the clock.</p>
      <ContactForm kind={isContactKind(about) ? about : "other"} email={u?.email ?? ""} link={page && /^\/(activity|events)\/[\w.-]+$/.test(page) ? siteUrl() + page : ""} />
      {email && <p>You can also email <a href={`mailto:${email}`}>{email}</a>.</p>}
      <h2>What happens next</h2>
      <ul>
        <li><b>Copyright:</b> we hide what you point to while we look at it, and tell the member who posted it. They can reply if they think it&apos;s a mistake.</li>
        <li><b>Your business or event:</b> we correct or remove the listing or photo. You can also <Link href="/business">claim your listing</Link> and edit it yourself.</li>
        <li><b>Your information:</b> we answer within 30 days. You can download or delete your data any time in Settings.</li>
        <li><b>Appeals:</b> a person looks at the decision again and tells you the outcome.</li>
      </ul>
      <p className="muted small">We keep closed requests for up to two years as a record, then delete them.</p>
    </LegalPage>
  );
}
