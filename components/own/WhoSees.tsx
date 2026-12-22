"use client";
/** Private or shared. Private is where everything starts. */
export default function WhoSees({ shared, onChange, what }: { shared: boolean; onChange: (v: boolean) => void; what: string }) {
  return (
    <fieldset className="own-who">
      <legend>Who can see it</legend>
      {[{ v: false, t: "Only me", d: "Nobody else can open it." }, { v: true, t: "Shared", d: `Other members can find it, open it and save their own copy, with your username on it. Only share ${what} you wrote.` }].map((o) => (
        <label key={o.t} className={shared === o.v ? "on" : ""}>
          <input type="radio" name="who" checked={shared === o.v} onChange={() => onChange(o.v)} />
          <span><b>{o.t}</b><small>{o.d}</small></span>
        </label>
      ))}
    </fieldset>
  );
}
