import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { addPiece, listPieces, updatePiece } from "@/lib/boardBlocks";
import { addResult, bestOf, cleanRecords, readRecord, sayRecord, type RecordItem, type Records } from "@/lib/records";
import { signup } from "@/lib/services";

const item = (type: RecordItem["type"], unit: string, log: [string, number, number?][]): RecordItem => ({ id: "a", name: "x", type, unit, log: log.map(([at, value, reps]) => ({ at, value, reps: reps ?? null })) });

describe("personal records", () => {
  it("reads and writes times and numbers", () => {
    expect(["24:30", "1:02:03", "45", "9.5"].map((x) => readRecord("fast", x))).toEqual([1470, 3723, 45, 9.5]);
    for (const bad of ["24:75", "abc", "", "-5", "1:2:3:4", "0"]) expect(readRecord("fast", bad)).toBeNull();
    expect(readRecord("weight", "102,5")).toBe(102.5);
    expect(readRecord("weight", "24:30")).toBeNull();
    expect(readRecord("reps", "8.5")).toBeNull();
    const say = (type: RecordItem["type"], unit: string, value: number, reps?: number) => sayRecord({ type, unit }, { value, reps });
    expect([say("fast", "time", 1470), say("long", "time", 3723), say("fast", "time", 59.96), say("weight", "lb", 225, 5), say("reps", "reps", 1), say("far", "km", 21.1)]).toEqual(["24:30", "1:02:03", "1:00", "225 lb × 5", "1 rep", "21.1 km"]);
  });
  it("knows which is better, and when it was first done", () => {
    expect(bestOf(item("fast", "time", [["2026-01-01", 1500], ["2026-02-01", 1450], ["2026-03-01", 1480]]))?.value).toBe(1450);
    expect(bestOf(item("weight", "lb", [["2026-01-01", 200, 3], ["2026-02-01", 200, 5], ["2026-03-01", 200, 5]]))?.at).toBe("2026-02-01");
    expect(bestOf(item("reps", "reps", []))).toBeNull();
    const w = item("weight", "lb", [["2026-02-01", 200]]);
    const old = addResult(w, { at: "2026-01-01", value: 180, reps: null });
    expect([old.record, old.item.log[0].value]).toEqual([false, 180]);
    expect(addResult(w, { at: "2026-03-01", value: 205, reps: null }).record).toBe(true);
  });
  it("drops what makes no sense", () => {
    const r = cleanRecords({ items: [{ id: "a", name: " Squat ", type: "nope", unit: "stone", log: [{ at: "2026-02-31", value: 5 }, { at: "2026-02-02", value: 100, reps: 2.5 }, { at: "2026-01-02", value: -1 }] }, { id: "a", name: "Twice" }, { id: "b", name: "" }] });
    expect(r).toEqual({ title: "Personal records", items: [{ id: "a", name: "Squat", type: "weight", unit: "lb", log: [{ at: "2026-02-02", value: 100, reps: null }] }] });
  });
  describe("on a board", () => {
    beforeEach(freshDB);
    it("keeps results on your board, and yours only", async () => {
      const [a, b] = [await signup({ email: "a@x.ca", password: "tall-green-lamp-9", name: "Ann" }), await signup({ email: "b@x.ca", password: "tall-green-lamp-9", name: "Bo" })];
      const p = await addPiece(a.id, { kind: "records", section: "movement", data: { items: [{ id: "s", name: "Squat", type: "weight", unit: "kg", log: [] }] } });
      const data = p.data as Records;
      await updatePiece(a.id, p.id, { data: { ...data, items: [addResult(data.items[0], { at: "2026-12-01", value: 100, reps: 5 }).item] } });
      expect(bestOf(((await listPieces(a.id, null)).pieces[0].data as Records).items[0])).toEqual({ at: "2026-12-01", value: 100, reps: 5 });
      expect((await listPieces(b.id, null)).pieces).toEqual([]);
      await expect(updatePiece(b.id, p.id, { data })).rejects.toThrow();
    });
  });
});
