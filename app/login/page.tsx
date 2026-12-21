import AuthForm from "@/components/AuthForm";

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const sp = await searchParams;
  return <AuthForm mode="login" notice={sp.reset ? "Your password was changed. Log in with your new password." : undefined} />;
}
