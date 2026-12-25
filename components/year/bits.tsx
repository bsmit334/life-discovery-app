import { YEAR, type YearPerson } from "@/lib/yearBoardKinds";
import Avatar from "../Avatar";

/** The big number every 2027 page opens with. */
export const Big = () => <span className="yb-big" aria-hidden="true">{YEAR}</span>;

/** Everyone on a board, overlapping, with a number for the rest. */
export function People({ people, size = 36, max = 6 }: { people: YearPerson[]; size?: number; max?: number }) {
  if (!people.length) return null;
  const more = people.length - max;
  return (
    <span className="yb-faces" role="img" aria-label={people.map((p) => p.name).join(", ")}>
      {people.slice(0, max).map((p) => <Avatar key={p.id} p={p} size={size} />)}
      {more > 0 && <span className="avatar" style={{ width: size, height: size }}>+{more}</span>}
    </span>
  );
}
