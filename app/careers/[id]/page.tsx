import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import Icon from "@/components/Icon";
import CareerCard from "@/components/careers/CareerCard";
import CareerPlan from "@/components/careers/CareerPlan";
import { CAREERS, CREDENTIAL_KINDS, FIELDS, ROUTES, careerById, jobBankUrl } from "@/lib/careers/data";
import { guideFor } from "@/lib/guides";
import { careerPhoto } from "@/lib/careers/photos";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const NEED = { required: "Required", helpful: "Boosts your chances", later: "Level-up later" } as const;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePageUser();
  const { id } = await params;
  const c = careerById(id);
  if (!c) notFound();
  const field = FIELDS.find((f) => f.id === c.field)!;
  const route = ROUTES.find((r) => r.id === c.route)!;
  const photo = careerPhoto(c.id, 1400, 0.32);
  const guides = (c.guides ?? []).map((g) => guideFor(g)).filter((g) => !!g);
  const related = CAREERS.filter((x) => x.id !== c.id && (x.field === c.field || x.styles[0] === c.styles[0])).slice(0, 6);

  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid careers">
        <Link href="/careers" className="icon-btn" aria-label="Back to careers" style={{ marginBottom: 8 }}><Icon name="back" /></Link>

        <header className={`cdetail-hero ${photo ? "has-photo" : ""}`} style={{ background: photo ? `linear-gradient(90deg, rgba(0,0,0,.72), rgba(0,0,0,.25)), url(${photo}) center / cover` : field.gradient }}>
          
          <div>
            <span className="cdetail-field">{field.name}</span>
            <h1>{c.title}</h1>
            <p>{c.oneLiner}</p>
          </div>
        </header>

        <div className="facts" style={{ margin: "14px 0" }}>
          <span className="fact">{route.short}</span>
          <span className="fact">{c.timeToStart}</span>
          {c.remoteFriendly && <span className="fact">Remote-friendly</span>}
          {c.regulated && <a className="fact" href={c.regulated.url} target="_blank" rel="noopener noreferrer">Regulated by {c.regulated.label} ↗</a>}
          <a className="fact" href={jobBankUrl(c.jobBank)} target="_blank" rel="noopener noreferrer">Ontario wages and outlook (Job Bank) ↗</a>
        </div>

        <CareerPlan career={c}>
          <div className="ctwo">
            <section className="cblock">
              <h2>A day in the job</h2>
              <ul className="clist">{c.dayToDay.map((d) => <li key={d}>{d}</li>)}</ul>
            </section>
            <section className="cblock">
              <h2>You'll probably like it if…</h2>
              <ul className="clist">{c.likeItIf.map((d) => <li key={d}>{d}</li>)}</ul>
            </section>
          </div>
        </CareerPlan>

        <section className="cblock">
          <h2>Certifications and licences</h2>
          <div className="ccreds">
            {c.credentials.map((cr) => {
              const kind = CREDENTIAL_KINDS.find((k) => k.id === cr.kind)!;
              return (
                <div key={cr.name} className="ccred">
                  <div className="row between" style={{ alignItems: "flex-start" }}>
                    <b>{cr.name}</b>
                    <span className={`cneed ${cr.need}`}>{NEED[cr.need]}</span>
                  </div>
                  <span className="muted small">{kind.name}</span>
                  {cr.what && <p className="small" style={{ margin: "6px 0 0" }}>{cr.what}</p>}
                  {cr.link && <a className="link small" href={cr.link.url} target="_blank" rel="noopener noreferrer">{cr.link.label} ↗</a>}
                </div>
              );
            })}
          </div>
          <Link href="/careers/certifications" className="link small">How certifications, licences and tickets differ →</Link>
        </section>

        {guides.length > 0 && (
          <section className="cblock">
            <h2>Step-by-step guides</h2>
            <p className="muted small" style={{ marginTop: -4 }}>Deeper how-tos in the app that you can save and plan with a date.</p>
            <div className="ckinds">
              {guides.map((g) => (
                <Link key={g!.id} href={`/activity/${g!.id}`} className="ckind">
                  <span className="muted small">{g!.kind === "cert" ? "Certification guide" : g!.kind === "business" ? "Side business guide" : "Skill path"}</span>
                  <b>{g!.title}</b>
                  <span className="muted small">{g!.summary}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="ctwo">
          <section className="cblock">
            <h2>Skills to build</h2>
            <div className="cchips">{c.skills.map((s) => <span key={s} className="chip static">{s}</span>)}</div>
          </section>
          <section className="cblock">
            <h2>Where it can lead</h2>
            <ul className="clist">{c.growth.map((g) => <li key={g}>{g}</li>)}</ul>
            {c.sideGig && <p className="small" style={{ marginTop: 10 }}><b>Side gig idea:</b> {c.sideGig}</p>}
          </section>
        </div>

        {(c.schools?.length || c.study) && (
          <section className="cblock">
            <h2>Degrees and where to study</h2>
            {c.schools && c.schools.length > 0 && (
              <div className="cschools">
                {c.schools.map((s) => (
                  <a key={s.name + s.programs} className="cschool" href={s.url} target="_blank" rel="noopener noreferrer">
                    <b>{s.name}</b>
                    <span className="small">{s.programs}</span>
                    <span className="muted small">{s.where} ↗</span>
                  </a>
                ))}
              </div>
            )}
            {c.study && <p className="small">In program lists, search for: <b>{c.study}</b></p>}
            <div className="clinks">
              <a className="link" href="https://www.fanshawec.ca/programs-and-courses" target="_blank" rel="noopener noreferrer">Fanshawe College (London) ↗</a>
              <a className="link" href="https://www.ontariocolleges.ca/en/programs" target="_blank" rel="noopener noreferrer">All Ontario colleges ↗</a>
              <a className="link" href="https://ouinfo.ca/programs/" target="_blank" rel="noopener noreferrer">Ontario universities ↗</a>
              <a className="link" href="https://www.ontario.ca/page/osap-ontario-student-assistance-program" target="_blank" rel="noopener noreferrer">OSAP funding ↗</a>
            </div>
          </section>
        )}

        <p className="muted small">Requirements checked against official sources on Dec 20, 2026. Rules and fees change, so confirm on the linked official page before you pay for anything.</p>

        {related.length > 0 && (
          <section>
            <h2 className="section-title">Also worth a look</h2>
            <div className="cgrid">{related.map((r) => <CareerCard key={r.id} c={r} />)}</div>
          </section>
        )}
      </div>
    </main>
  );
}
