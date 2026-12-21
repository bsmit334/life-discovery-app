import { ResetPasswordForm } from "@/components/PasswordForms";
export const metadata = { title: "Choose a new password · Lively", referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const sp = await searchParams;
  return <ResetPasswordForm token={String(sp.token || "")} />;
}
