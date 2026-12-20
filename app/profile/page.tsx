import Link from "next/link";
import Nav from "@/components/Nav";
import PreferencesForm from "@/components/PreferencesForm";
import AccountActions from "@/components/AccountActions";
import { requirePageUser } from "@/lib/session";
import { getPreferences, listBoard, listReflections } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const saved = (await listBoard(u.id)).length;
  const tried = (await listReflections(u.id)).length;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <div className="center">
          <div className="avatar lg" style={{ margin: "8px auto 12px" }}>{u.name.slice(0, 1).toUpperCase()}</div>
          <h1 style={{ fontSize: 32 }}>{u.name}</h1>
          <p className="muted small">{saved} saved · {tried} tried</p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link href="/board" className="btn">Life Board</Link>
            <Link href="/journey" className="btn">Journey</Link>
          </div>
        </div>
        <h2 className="section-title center">Discover yourself</h2>
        <p className="muted center">Your feed uses these answers plus your Interested / Want to try / Not for me taps. It never locks you into a type: about 1 in 4 ideas is deliberately something different.</p>
        <PreferencesForm initial={await getPreferences(u.id)} mode="edit" />
        <div className="panel">
          <h2>Run a business or club?</h2>
          <p className="muted">Submit an activity for the London pilot. Free during the pilot, reviewed before it appears.</p>
          <Link href="/business" className="btn dark">Submit an activity</Link>
        </div>
        <AccountActions />
        <p className="muted small center">Signed in as {u.email}</p>
      </div>
    </main>
  );
}
