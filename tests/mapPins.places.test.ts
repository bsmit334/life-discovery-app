import { expect, it } from "vitest";
import { freshDB } from "./helpers";
import { allPublished, mapPlaces } from "@/lib/services";

// Found by comparing every pin with other listings on the same street (Dec 23, 2026).
it("a pin sits at the listing's address, or there is none, and shops filed as restaurants stay out", async () => {
  await freshDB();
  const [london, toronto, map] = [await allPublished("london"), await allPublished("toronto"), await mapPlaces("london")];
  const at = (id: string) => [...london, ...toronto].find((a) => a.id === id);
  expect(at("spot_99afae5b438447fd")).toMatchObject({ address: "520 Wellington Rd., London, ON", lat: 42.95566 });
  expect(at("tor_eat_9de78582d82848ff")!.lat).toBeCloseTo(43.648, 2);
  expect(at("spot_4c9b6c8dca8644e8")!.lat).toBeUndefined(); // still listed, just not on the map
  expect(map.some((a) => a.id === "spot_4c9b6c8dca8644e8")).toBe(false);
  for (const gone of ["Pardon Services Canada", "Dc Electrical Services", "Pie in the Sky", "Stacked Pancake House", "Crabby Joe's", "Panera Bread"])
    expect([...london, ...toronto].filter((a) => a.title === gone), gone).toEqual([]);
});
