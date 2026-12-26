import Nav from "@/components/Nav";
import { SurveyForm } from "@/components/PilotSurvey";
import { requirePageUser } from "@/lib/session";
import { surveyStatus } from "@/lib/survey";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pilot feedback · Lively" };

export default async function Page() {
  const u = await requirePageUser({ next: "/feedback" });
  const s = await surveyStatus(u.id);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <div>
          <h1 style={{ fontSize: 24, margin: 0 }}>Pilot feedback</h1>
          <p className="muted" style={{ margin: "6px 0 0" }}>
            Lively is in a small pilot in London and Toronto, Ontario. Your honest answers tell us whether it's worth building, and what to fix first.
            {s.lastAnsweredAt && ` You last answered on ${new Date(s.lastAnsweredAt).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "America/Toronto" })}. Answer again any time things change.`}
          </p>
        </div>
        <div className="panel">
          {s.available ? <SurveyForm /> : <p className="muted" style={{ margin: 0 }}>The pilot survey isn't switched on yet. Check back soon.</p>}
        </div>
      </div>
    </main>
  );
}
