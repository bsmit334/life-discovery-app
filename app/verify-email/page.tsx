import Link from "next/link";
import { AuthShell } from "@/components/AuthForm";
import { currentUser } from "@/lib/session";
import { verifyEmail } from "@/lib/trust";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm your email · Lively", referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const sp = await searchParams;
  const ok = await verifyEmail(String(sp.token || ""));
  const u = await currentUser();
  return (
    <AuthShell title={ok ? "Email confirmed" : "That link didn't work"}>
      <p style={{ marginTop: 16 }}>
        {ok
          ? "Thanks. Your email is confirmed, so we can help you get back in if you ever forget your password."
          : "The link has expired or was already used. If your email isn't confirmed yet, you can send a new link from the banner on your home page."}
      </p>
      <Link href={u ? "/home" : "/login"} className="btn primary block">{u ? "Go to Lively" : "Log in"}</Link>
    </AuthShell>
  );
}
