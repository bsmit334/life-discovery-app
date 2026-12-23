import { moodOf } from "@/lib/journalKinds";

const MOUTHS: Record<number, string> = { 1: "M8 17q4-4.500 8 0", 2: "M8.500 16.200q3.500-2 7 0", 3: "M8.500 15.500h7", 4: "M8.500 14.800q3.500 2.600 7 0", 5: "M7.800 14q4.200 5.500 8.400 0z" };
/** A drawn face for how a day felt. */
export default function Mood({ n, size = 24 }: { n: number; size?: number | string }) {
  const m = moodOf(n);
  if (!m) return null;
  return (
    <svg className="mood" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="11" fill={m.color} />
      <circle cx="8.700" cy="9.800" r="1.300" fill="#1f1b17" /><circle cx="15.300" cy="9.800" r="1.300" fill="#1f1b17" />
      <path d={MOUTHS[n]} fill={n === 5 ? "#1f1b17" : "none"} stroke="#1f1b17" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
