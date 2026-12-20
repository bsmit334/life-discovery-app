import Link from "next/link";
import Nav from "@/components/Nav";
import BusinessForm from "@/components/BusinessForm";
import { requirePageUser } from "@/lib/session";
import { mySubmissions } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const subs = await mySubmissions(u.id);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <Link href="/settings" className="muted small">← Back to settings</Link>
        <h1 style={{ fontSize: 32 }}>Become a founding partner</h1>
        <p className="muted">Free during the London pilot. We'll show your activity to people actively looking for something new and link straight to your booking page. We can't promise traffic or sales.</p>
        {subs.length > 0 && (
          <div className="panel">
            <h3>Your submissions</h3>
            {subs.map((s) => <div key={s.id} className="list-row" style={{ justifyContent: "space-between" }}><Link href={`/activity/${s.id}`} style={{ fontWeight: 600 }}>{s.title}</Link><span className="pill static">{s.status}</span></div>)}
          </div>
        )}
        <BusinessForm />
      </div>
    </main>
  );
}
