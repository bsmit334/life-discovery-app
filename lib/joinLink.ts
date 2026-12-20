import { redirect } from "next/navigation";
import { currentUser } from "./session";

/** Invite links: send people who aren't signed in to log in (or sign up) and come straight back. */
export async function userOrLogin(path: string) {
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(path)}`);
  return u;
}
