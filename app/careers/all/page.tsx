import Link from "next/link";
import Nav from "@/components/Nav";
import Icon from "@/components/Icon";
import CatalogBrowser from "@/components/careers/CatalogBrowser";
import { NOC_CATEGORIES, OCCUPATIONS, TEER } from "@/lib/careers/catalog";
import { currentCity } from "@/lib/city";
import { pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  // Anyone can browse; saving or planning asks a signed-out visitor to sign up.
  const { user: u } = await pageViewer();
  const city = await currentCity();
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid careers">
        <Link href="/careers" className="icon-btn" aria-label="Back to careers" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <section className="chero">
          <p className="chero-kicker">Careers · Every job in Canada</p>
          <h1>All {OCCUPATIONS.length} occupations, A to Z</h1>
          <p>The full official list Canada uses to sort every job (the National Occupational Classification). Search any job, see how much training it takes, and jump straight to openings and people doing it in {city.name}.</p>
        </section>
        <CatalogBrowser occupations={OCCUPATIONS} categories={NOC_CATEGORIES} teer={TEER} city={{ id: city.id, name: city.name }} initialQ={typeof q === "string" ? q.slice(0, 100) : ""} />
        <p className="muted small" style={{ marginTop: 18 }}>
          Source: Statistics Canada, NOC 2021 Version 1.0 (Open Government Licence - Canada). "Also called" titles come from the US O*NET list via
          {" "}<a className="link" href="https://github.com/thedaisTMU/NOC_ONet_Crosswalk" target="_blank" rel="noopener noreferrer">The Dais at TMU's NOC to O*NET crosswalk</a>.
        </p>
      </div>
    </main>
  );
}
