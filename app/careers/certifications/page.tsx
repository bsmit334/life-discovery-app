import Link from "next/link";
import Nav from "@/components/Nav";
import Icon from "@/components/Icon";
import { CREDENTIAL_KINDS, credentialLibrary } from "@/lib/careers/data";
import { pageViewer } from "@/lib/session";
import { outHref, outRel } from "@/lib/affiliate";

export const dynamic = "force-dynamic";

const NEED = { required: "required", helpful: "helps", later: "later" } as const;

export default async function Page() {
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u } = await pageViewer();
  const lib = credentialLibrary();
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid careers">
        <Link href="/careers" className="icon-btn" aria-label="Back to careers" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <section className="chero">
          <p className="chero-kicker">Careers · Credentials</p>
          <h1>Certifications, licences and tickets</h1>
          <p>Seven kinds of credentials, what each one means, and which careers need them. Start with the cheap, fast ones that get you in the door; plan the big ones once you know you love the work.</p>
        </section>
        {CREDENTIAL_KINDS.map((k) => {
          const items = lib.filter((c) => c.kind === k.id);
          return (
            <section key={k.id} id={k.id} className="cblock" style={{ scrollMarginTop: 90 }}>
              <h2>{k.name}</h2>
              <p className="small">{k.what}</p>
              <p className="small muted"><b>Tip:</b> {k.tip}</p>
              <div className="ccreds">
                {items.map((c) => (
                  <div key={c.name} className="ccred">
                    <b>{c.name}</b>
                    {c.what && <p className="small" style={{ margin: "4px 0 0" }}>{c.what}</p>}
                    {c.link && <a className="link small" href={outHref(c.link.url, { src: "career" })} target="_blank" rel={outRel(c.link.url)}>{c.link.label} ↗︎</a>}
                    <div className="cchips" style={{ marginTop: 8 }}>
                      {c.careers.map((x) => <Link key={x.id} href={`/careers/${x.id}`} className="chip">{x.title} · {NEED[x.need as keyof typeof NEED]}</Link>)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
