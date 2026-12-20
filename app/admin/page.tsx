import Nav from "@/components/Nav";
import AdminPanel from "@/components/AdminPanel";
import { requirePageUser } from "@/lib/session";
import { adminOverview } from "@/lib/services";
import { adminPostReports } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser({ admin: true });
  return (
    <main className="page">
      <Nav admin name={u.name} />
      <div className="mid stack">
        <h1 style={{ fontSize: 32 }}>Curation & admin</h1>
        <p className="muted">Review business submissions, handle reports, tune tags and quality (they feed the recommendations), and watch pilot metrics.</p>
        <AdminPanel initial={{ ...(await adminOverview(u.id)), postReports: await adminPostReports(u.id) }} />
      </div>
    </main>
  );
}
