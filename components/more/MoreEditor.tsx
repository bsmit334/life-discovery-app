"use client";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { BLANK_RECIPE, blankItem, MAX_MORE_ITEMS, recipeDraft, type ItemDraft, type MoreDraft } from "@/lib/moreKinds";
import type { moreOptions } from "@/lib/postMore";
import Icon from "../Icon";
import PhotoField from "../own/PhotoField";

type Options = Awaited<ReturnType<typeof moreOptions>>;
let kept: Options | null = null;
/** Whether it's switched on, and what can be filled in. Shows the last answer while it asks again. */
export function useMoreOptions(): Options | null {
  const [data, setData] = useState(kept);
  useEffect(() => {
    let live = true;
    call<Options>("/api/more", undefined, "GET").then((r) => { kept = r; if (live) setData(r); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return data;
}

/** The form behind "See more": notes, a recipe, and products or links. */
export default function MoreEditor({ value: d, onChange, options, onBusy }: { value: MoreDraft; /** Always changes the latest draft: a photo can finish uploading long after it was picked. */ onChange: (change: (d: MoreDraft) => MoreDraft) => void; options: Options; onBusy: (b: boolean) => void }) {
  const [err, setErr] = useState("");
  const set = (p: Partial<MoreDraft>) => onChange((x) => ({ ...x, ...p }));
  const rec = (p: Partial<NonNullable<MoreDraft["recipe"]>>) => onChange((x) => (x.recipe ? { ...x, recipe: { ...x.recipe, ...p } } : x));
  const item = (id: string, p: Partial<ItemDraft>) => onChange((o) => ({ ...o, items: o.items.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const uploads = useRef(0);
  const busy = (b: boolean) => { uploads.current += b ? 1 : -1; onBusy(uploads.current > 0); };
  const full = d.items.length >= MAX_MORE_ITEMS;
  const unused = options.products.filter((p) => !d.items.some((x) => x.name === p.name && x.url === p.url));
  return (
    <div className="more-form">
      <div className="field"><label htmlFor="m-t">Name on the button (optional)</label><input id="m-t" maxLength={60} value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. My chili recipe, or Shop this look" /></div>
      <div className="field"><label htmlFor="m-n">Notes</label><textarea id="m-n" rows={4} maxLength={3000} value={d.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Anything that doesn't fit in the video: tips, sizes, where you got it, how to book" /></div>

      {d.recipe ? (
        <fieldset className="more-part">
          <legend>Recipe</legend>
          <button type="button" className="btn sm more-drop" onClick={() => set({ recipe: null })}>Remove</button>
          <div className="field"><label htmlFor="m-rt">Name</label><input id="m-rt" maxLength={100} value={d.recipe.title} onChange={(e) => rec({ title: e.target.value })} placeholder="e.g. Weeknight chili" /></div>
          <div className="own-two">
            <div className="field"><label htmlFor="m-rs">Servings</label><input id="m-rs" inputMode="numeric" maxLength={3} value={d.recipe.serves} onChange={(e) => rec({ serves: e.target.value })} placeholder="4" /></div>
            <div className="field"><label htmlFor="m-rm">Time</label><input id="m-rm" maxLength={60} value={d.recipe.time} onChange={(e) => rec({ time: e.target.value })} placeholder="35 min" /></div>
          </div>
          <div className="field"><label htmlFor="m-ri">Ingredients, one per line</label><textarea id="m-ri" rows={5} value={d.recipe.ingredients} onChange={(e) => rec({ ingredients: e.target.value })} placeholder={"1 lb ground beef\n1 can black beans"} /></div>
          <div className="field"><label htmlFor="m-rh">Steps, one per line</label><textarea id="m-rh" rows={5} value={d.recipe.method} onChange={(e) => rec({ method: e.target.value })} placeholder={"Brown the beef.\nAdd everything else and simmer 25 minutes."} /></div>
          <div className="field"><label htmlFor="m-rn">Tips (optional)</label><textarea id="m-rn" rows={2} maxLength={1000} value={d.recipe.tips} onChange={(e) => rec({ tips: e.target.value })} /></div>
        </fieldset>
      ) : null}

      {d.items.map((x, n) => (
        <fieldset key={x.id} className="more-part">
          <legend>Product or link {n + 1}</legend>
          <button type="button" className="btn sm more-drop" onClick={() => onChange((o) => ({ ...o, items: o.items.filter((y) => y.id !== x.id) }))}>Remove</button>
          <div className="field"><label htmlFor={`m-${x.id}-n`}>Name</label><input id={`m-${x.id}-n`} maxLength={100} value={x.name} onChange={(e) => item(x.id, { name: e.target.value })} placeholder="e.g. Our cookbook, cast iron pan, class sign-up" /></div>
          <div className="own-two wide">
            <div className="field"><label htmlFor={`m-${x.id}-u`}>Link</label><input id={`m-${x.id}-u`} inputMode="url" autoCapitalize="none" maxLength={1000} value={x.url} onChange={(e) => item(x.id, { url: e.target.value })} placeholder="yourshop.ca/item" /></div>
            <div className="field"><label htmlFor={`m-${x.id}-p`}>Price (optional)</label><input id={`m-${x.id}-p`} maxLength={40} value={x.price} onChange={(e) => item(x.id, { price: e.target.value })} placeholder="$35" /></div>
          </div>
          <PhotoField value={x.preview ?? null} onChange={(v) => item(x.id, { photo: v, ...(v ? {} : { preview: undefined }) })} onError={setErr} onBusy={busy} />
        </fieldset>
      ))}
      {err && <p className="error" role="alert">{err}</p>}

      <div className="row">
        {!d.recipe && <button type="button" className="btn sm" onClick={() => set({ recipe: { ...BLANK_RECIPE } })}><Icon name="plus" size={14} /> Recipe</button>}
        {!full && <button type="button" className="btn sm" onClick={() => set({ items: [...d.items, blankItem()] })}><Icon name="plus" size={14} /> Product or link</button>}
      </div>
      {!d.recipe && options.recipes.length > 0 && (
        <div className="field"><label htmlFor="m-pr">Or use one of your recipes</label>
          <select id="m-pr" value="" onChange={(e) => { const r = options.recipes[Number(e.target.value)]; if (r) set({ recipe: recipeDraft(r.title, r.data) }); }}>
            <option value="">Pick a recipe</option>{options.recipes.map((r, i) => <option key={i} value={i}>{r.title}</option>)}
          </select></div>
      )}
      {!full && unused.length > 0 && (
        <div className="field"><label htmlFor="m-pp">Or add from your page</label>
          <select id="m-pp" value="" onChange={(e) => { const p = unused[Number(e.target.value)]; if (p) set({ items: [...d.items, { ...blankItem(), name: p.name, price: p.price, url: p.url, photo: p.photo, preview: p.photo ?? undefined }] }); }}>
            <option value="">Pick a product</option>{unused.map((p, i) => <option key={i} value={i}>{p.name}{p.price ? ` · ${p.price}` : ""}</option>)}
          </select></div>
      )}
      {d.items.some((x) => x.url.trim()) && (
        <label className="more-earns"><input type="checkbox" checked={d.earns} onChange={(e) => set({ earns: e.target.checked })} />
          <span className="small"><b>I earn from these links.</b> <span className="muted">Tick this for affiliate or referral links. We&apos;ll say so beside them, as Canadian advertising rules expect.</span></span></label>
      )}
    </div>
  );
}
