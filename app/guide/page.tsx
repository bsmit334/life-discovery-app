import Nav from "@/components/Nav";
import Guide from "@/components/Guide";
import { pageViewer } from "@/lib/session";
import { currentCity } from "@/lib/city";
import { getPreferences } from "@/lib/services";
import StoryRow from "@/components/StoryRow";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

export default async function Page() {
  const { user: u } = await pageViewer();
  const prefs = u ? await getPreferences(u.id) : null;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/guide" />
      <div className="mid"><Guide cityName={(await currentCity()).name} signedIn={!!u} initialInterests={prefs?.interests ?? []} /></div>
    </main>
  );
}
