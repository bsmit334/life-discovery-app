import { currentUser } from "@/lib/session";
import NavBar from "./NavBar";

/** The bars on every page. Looks up the profile photo here so pages don't have to pass it along. */
export default async function Nav(props: { admin?: boolean; name?: string; immersive?: boolean; guest?: boolean }) {
  const u = props.guest ? null : await currentUser();
  return <NavBar {...props} username={u?.username} avatarUrl={u?.avatarUrl} />;
}
