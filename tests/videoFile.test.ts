import { describe, expect, it } from "vitest";
import { within } from "@/lib/videoFile";

describe("never waiting forever", () => {
  it("gives up when time runs out or someone cancels", async () => {
    const never = new Promise(() => {});
    await expect(within(never, 10, "Too slow.")).rejects.toThrow("Too slow.");
    const stop = new AbortController();
    const waiting = within(never, 5000, "Too slow.", stop.signal);
    stop.abort();
    await expect(waiting).rejects.toThrow("Stopped.");
  });
});
