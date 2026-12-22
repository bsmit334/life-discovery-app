import LegalPage from "@/components/LegalPage";
import UnsubscribeButton from "@/components/UnsubscribeButton";

export const metadata = { title: "Stop emails · Lively", robots: { index: false }, referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ u?: string; s?: string }> }) {
  const { u = "", s = "" } = await searchParams;
  return (
    <LegalPage title="Stop reminder emails" plain>
      <p>This turns off reminders, weekend picks and friend updates by email. You&apos;ll still get emails you ask for, like a password reset.</p>
      <UnsubscribeButton u={u} s={s} />
    </LegalPage>
  );
}
