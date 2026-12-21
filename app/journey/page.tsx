import { redirect } from "next/navigation";

// Journey now lives inside the Life Board, as its own tab.
export default function Page() {
  redirect("/board?tab=journey");
}
