import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import Icon from "@/components/Icon";
import CareerCard from "@/components/careers/CareerCard";
import CareerPlan from "@/components/careers/CareerPlan";
import { CAREERS, CREDENTIAL_KINDS, FIELDS, ROUTES, careerById, jobBankUrl } from "@/lib/careers/data";
import { guideFor } from "@/lib/guides";
import { careerPhoto } from "@/lib/careers/photos";
import { pageViewer } from "@/lib/session";
import { currentCity } from "@/lib/city";
import { coffeeChat, deadlinesFor, employersFor, networkFor, searchesFor } from "@/lib/careers/act";
import CopyText from "@/components/careers/CopyText";
import { outHref, outRel } from "@/lib/affiliate";
import ReferralLinks from "@/components/ReferralLinks";

export const dynamic = "force-dynamic";

const NEED = { required: "Required", helpful: "Boosts your chances", later: "Level-up later" } as const;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u } = await pageViewer();
  const { id } = await params;
  const c = careerById(id);
  if (!c) notFound();
  const field = FIELDS.find((f) => f.id === c.field)!;
  const route = ROUTES.find((r) => r.id === c.route)!;
  const photo = careerPhoto(c.id, 1400, 0.32);
  const guides = (c.guides ?? []).map((g) => guideFor(g)).filter((g) => !!g);
  const city = await currentCity();
  const searches = searchesFor(c, city.id);
  const employers = employersFor(c.id, city.id);
  const network = networkFor(c, city.id);
  const deadlines = deadlinesFor(c);
  const related = CAREERS.filter((x) => x.id !== c.id && (x.field === c.field || x.styles[0] === c.styles[0])).slice(0, 6);

  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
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
          {c.regulated && <a className="fact" href={outHref(c.regulated.url, { src: "career" })} target="_blank" rel={outRel(c.regulated.url)}>Regulated by {c.regulated.label} ↗︎</a>}
          <a className="fact" href={outHref(jobBankUrl(c.jobBank), { src: "career" })} target="_blank" rel={outRel(jobBankUrl(c.jobBank))}>Ontario wages and outlook (Job Bank) ↗︎</a>
        </div>

        <nav className="csearch" aria-label="Search now">
          <span className="muted small">Search now in {city.name}:</span>
          {searches.map((s) => (
            <a key={s.label} className="chip" href={outHref(s.url, { src: "career" })} target="_blank" rel={outRel(s.url)} title={s.note}>{s.label} ↗︎</a>
          ))}
        </nav>

        <CareerPlan career={c} city={city.id}>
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

        <section className="cblock" id="act">
          <h2>Act on it in {city.name}</h2>
          <p className="muted small" style={{ marginTop: -4 }}>Places to work, people to meet and dates to hit. Links open the real sites; switch city at the top of the app.</p>
          <div className="cact">
            {employers.length > 0 && (
              <div className="cact-col">
                <h3>Places to work</h3>
                <ul className="cact-list">
                  {employers.map((e) => <li key={e.name}><a className="link" href={outHref(e.url, { src: "career" })} target="_blank" rel={outRel(e.url)}>{e.name} ↗︎</a></li>)}
                </ul>
                <p className="muted small">Plus every opening on <a className="link" href={outHref(searches.find((s) => s.label === "Job Bank")!.url, { src: "career" })} target="_blank" rel={outRel(searches.find((s) => s.label === "Job Bank")!.url)}>Job Bank</a> and <a className="link" href={outHref(searches[0].url, { src: "career" })} target="_blank" rel={outRel(searches[0].url)}>LinkedIn</a>.</p>
              </div>
            )}
            <div className="cact-col">
              <h3>Network</h3>
              <ul className="cact-list">
                {network.map((n) => <li key={n.url}><a className="link" href={outHref(n.url, { src: "career" })} target="_blank" rel={outRel(n.url)}>{n.label} ↗︎</a></li>)}
                <li><a className="link" href={outHref(searches[1].url, { src: "career" })} target="_blank" rel={outRel(searches[1].url)}>People doing this job in {city.name} ↗︎</a></li>
              </ul>
            </div>
            {deadlines.length > 0 && (
              <div className="cact-col">
                <h3>Application deadlines</h3>
                <ul className="cact-list">
                  {deadlines.map((d) => <li key={d.what}><b className="small">{d.what}</b><br /><span className="small">{d.when}</span><br /><a className="link small" href={outHref(d.link.url, { src: "career" })} target="_blank" rel={outRel(d.link.url)}>{d.link.label} ↗︎</a></li>)}
                </ul>
              </div>
            )}
          </div>
          <h3 style={{ marginTop: 16 }}>Ask for a coffee chat</h3>
          <p className="muted small" style={{ marginTop: -4 }}>Send this to someone doing the job. Short, specific and easy to say yes to.</p>
          <CopyText text={coffeeChat(c)} />
        </section>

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
                  {cr.link && <a className="link small" href={outHref(cr.link.url, { src: "career" })} target="_blank" rel={outRel(cr.link.url)}>{cr.link.label} ↗︎</a>}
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
            <ReferralLinks src="career" title="Learn it online" queries={{ courses: c.title, books: c.title }} />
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
                  <a key={s.name + s.programs} className="cschool" href={outHref(s.url, { src: "career" })} target="_blank" rel={outRel(s.url)}>
                    <b>{s.name}</b>
                    <span className="small">{s.programs}</span>
                    <span className="muted small">{s.where} ↗︎</span>
                  </a>
                ))}
              </div>
            )}
            {c.study && <p className="small">In program lists, search for: <b>{c.study}</b></p>}
            <div className="clinks">
              <a className="link" href="https://www.fanshawec.ca/programs-and-courses" target="_blank" rel="noopener noreferrer">Fanshawe College (London) ↗︎</a>
              <a className="link" href="https://www.ontariocolleges.ca/en/programs" target="_blank" rel="noopener noreferrer">All Ontario colleges ↗︎</a>
              <a className="link" href="https://ouinfo.ca/programs/" target="_blank" rel="noopener noreferrer">Ontario universities ↗︎</a>
              <a className="link" href="https://www.ontario.ca/page/osap-ontario-student-assistance-program" target="_blank" rel="noopener noreferrer">OSAP funding ↗︎</a>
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
