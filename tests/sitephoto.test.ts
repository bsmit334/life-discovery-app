import { describe, expect, it } from "vitest";
import { extractPreviewImage, siteLabel, withSitePhoto } from "@/lib/sitephoto";
import type { Activity } from "@/lib/types";

describe("website preview photos", () => {
  it("reads og:image in either attribute order and resolves relative urls", () => {
    expect(extractPreviewImage(`<meta property="og:image" content="https://cdn.x.com/a.jpg">`, "https://x.com")).toBe("https://cdn.x.com/a.jpg");
    expect(extractPreviewImage(`<meta content="/img/hero.jpg" property="og:image" />`, "https://x.com/about")).toBe("https://x.com/img/hero.jpg");
    expect(extractPreviewImage(`<meta name="twitter:image" content="http://x.com/t.png">`, "https://x.com")).toBe("https://x.com/t.png");
  });
  it("skips logos, svgs and pages without a preview", () => {
    expect(extractPreviewImage(`<meta property="og:image" content="https://x.com/logo.png">`, "https://x.com")).toBeNull();
    expect(extractPreviewImage(`<meta property="og:image" content="https://x.com/a.svg">`, "https://x.com")).toBeNull();
    expect(extractPreviewImage(`<title>hi</title>`, "https://x.com")).toBeNull();
  });
  it("puts the site photo in front only for places with a website, keeping the usual photo", () => {
    const a = { id: "p1", website: "https://www.goodspot.ca/", media: { kind: "image", emoji: "", gradient: "", url: "u" } } as Activity;
    const out = withSitePhoto(a, new Map([["p1", "https://goodspot.ca/og.jpg"]]));
    expect(out.media.site).toEqual({ image: "https://goodspot.ca/og.jpg", label: "goodspot.ca", url: "https://www.goodspot.ca/" });
    expect(out.media.url).toBe("u");
    expect(withSitePhoto({ ...a, website: undefined }, new Map([["p1", "x"]])).media.site).toBeUndefined();
    expect(siteLabel("https://www.a.ca/x")).toBe("a.ca");
  });
});
