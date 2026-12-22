import Link from "next/link";

export default function FoodTabs({ on }: { on: "out" | "cook" | "diary" }) {
  return (
    <div className="tabs">
      <Link href="/food" className={on === "out" ? "on" : ""}>Eat out</Link>
      <Link href="/food?tab=cook" className={on === "cook" ? "on" : ""}>Cook at home</Link>
      <Link href="/food/diary" className={on === "diary" ? "on" : ""}>Food diary</Link>
    </div>
  );
}
