import AuthForm from "@/components/AuthForm";
import { accountsHere, listAccounts } from "@/lib/deviceAccounts";

export default async function Page() {
  return <AuthForm mode="signup" here={listAccounts(await accountsHere())} />;
}
