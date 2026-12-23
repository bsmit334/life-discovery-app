// Finds each artist in lib/musicArtists.ts at Apple Music and saves their number in lib/data/music-artists.json.
// Run after adding artists: node scripts/match-artists.mjs. Apple allows about 20 questions a minute, so it
// waits between them. Only exact names count; anything unsure is listed so a person can check it.
import fs from "node:fs";
const FILE = "lib/data/music-artists.json";
const known = JSON.parse(fs.readFileSync(FILE, "utf8"));
const slugOf = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const [tried, big] = fs.readFileSync("lib/musicArtists.ts", "utf8").split("export const BIG_NAMES");
const names = [
  ...tried.split("\n").filter((l) => / \| .* \| /.test(l) && !l.startsWith("//")).map((l) => l.split("|")[0].trim()),
  ...[...big.matchAll(/^  \w+: "(.*)",$/gm)].flatMap((m) => m[1].split(",").map((x) => x.trim())),
];
for (const name of names) {
  const slug = slugOf(name);
  if (known[slug]) continue;
  const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(name)}&entity=musicArtist&limit=10&country=ca`);
  if (!res.ok) { console.log(`${name}: ${res.status}, stopping. Wait a few minutes, then run it again: it carries on from here.`); break; }
  const same = (await res.json()).results.filter((r) => slugOf(r.artistName) === slug);
  if (same.length) known[slug] = same[0].artistId;
  console.log(`${same.length === 1 ? "ok   " : same.length ? "CHECK" : "NONE "} ${name}: ${same.map((r) => `${r.artistId} ${r.primaryGenreName}`).join(", ")}`);
  fs.writeFileSync(FILE, JSON.stringify(known, null, 1) + "\n");
  await new Promise((r) => setTimeout(r, 10000));
}
