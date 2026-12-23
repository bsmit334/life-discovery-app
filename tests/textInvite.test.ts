import { describe, expect, it } from "vitest";
import { forServer, inviteText, looksLikePhone, readPhone, showPhone, smsHref } from "@/lib/textInvite";

describe("texting a plan to a phone number", () => {
  it("reads numbers the way people type them", () => {
    for (const n of ["519 555 0123", "(519) 555-0123", "1-519-555-0123", "+1 519.555.0123"]) expect(readPhone(n)).toBe("+15195550123");
    expect(readPhone("+44 7700 900123")).toBe("+447700900123");
    for (const n of ["555-0123", "Marcus", "", "519555012x", "25195550123"]) expect(readPhone(n)).toBeNull();
    expect(showPhone("+15195550123")).toBe("(519) 555-0123");
  });
  it("tells a number from a name", () => {
    expect(looksLikePhone("519 5")).toBe(true);
    for (const n of ["sam 2001", "sam", "19", ""]) expect(looksLikePhone(n)).toBe(false);
  });
  it("never sends a number to the server", () => {
    expect(forServer({ people: ["sam"], groups: ["g"], phones: ["+15195550123"] })).toEqual({ people: ["sam"], groups: ["g"] });
  });
  it("writes the day, the time and the link, and survives symbols in a title", () => {
    const text = inviteText({ title: "Fish & chips", planDate: "2027-01-02", timeText: "10 p.m." }, "https://x.ca/s/abc");
    expect(text).toContain("Fish & chips: Saturday, January 2, 10 p.m. Are you in?");
    const href = smsHref("+15195550123", text);
    expect(href.startsWith("sms:+15195550123?&body=")).toBe(true);
    expect(decodeURIComponent(href.split("body=")[1])).toBe(text);
  });
});
