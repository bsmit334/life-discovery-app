import AuthForm from "@/components/AuthForm";
import { accountsHere, listAccounts } from "@/lib/deviceAccounts";

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const sp = await searchParams;
  return <AuthForm mode="login" here={listAccounts(await accountsHere())} notice={sp.reset ? "Your password was changed. Log in with your new password." : undefined} />;
}
