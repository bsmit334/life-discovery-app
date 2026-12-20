import PreferencesForm from "@/components/PreferencesForm";
import { requirePageUser } from "@/lib/session";
import { getPreferences } from "@/lib/services";

export default async function Page() {
  const u = await requirePageUser({ allowUnonboarded: true });
  return (
    <main style={{ padding: "28px 16px 40px" }}>
      <div className="narrow">
        <p className="muted small center" style={{ marginBottom: 6 }}>Welcome, {u.name}. Three quick questions, all optional.</p>
        <PreferencesForm initial={await getPreferences(u.id)} mode="onboarding" />
      </div>
    </main>
  );
}
