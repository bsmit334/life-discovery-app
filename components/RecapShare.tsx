"use client";
import { useState } from "react";

/** Draws a story-sized (1080 x 1920) recap card in the browser and shares or downloads it. Numbers only. */
export default function RecapShare({ label, stats, topArea }: { label: string; stats: { n: number; label: string }[]; topArea?: string }) {
  const [msg, setMsg] = useState("");
  async function make(): Promise<Blob> {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1920;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 1920);
    grad.addColorStop(0, "#164A3A");
    grad.addColorStop(1, "#0d2e24");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1080, 1920);
    const font = (w: number, s: number) => `${w} ${s}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
    g.fillStyle = "#C5DC58";
    g.font = font(600, 44);
    g.fillText("MY MONTH ON LIVELY", 96, 260);
    g.fillStyle = "#ffffff";
    g.font = font(700, 120);
    g.fillText(label.split(" ")[0], 96, 400);
    g.font = font(500, 56);
    g.globalAlpha = 0.7;
    g.fillText(label.split(" ")[1] ?? "", 96, 480);
    g.globalAlpha = 1;
    stats.forEach((s, i) => {
      const y = 700 + i * 230;
      g.fillStyle = "#C5DC58";
      g.font = font(700, 170);
      g.fillText(String(s.n), 96, y);
      const w = g.measureText(String(s.n)).width;
      g.fillStyle = "#ffffff";
      g.font = font(600, 60);
      g.fillText(s.label, 96 + w + 36, y - 10);
    });
    if (topArea) {
      g.fillStyle = "#ffffff";
      g.font = font(500, 52);
      g.fillText(`Most into: ${topArea}`, 96, 700 + stats.length * 230 + 20);
    }
    g.fillStyle = "#C5DC58";
    g.font = font(700, 64);
    g.fillText("lively", 96, 1800);
    g.fillStyle = "#ffffff";
    g.font = font(500, 38);
    g.globalAlpha = 0.75;
    g.fillText("Try something new this month", 96, 1850);
    return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
  }
  async function share() {
    setMsg("");
    const blob = await make();
    const file = new File([blob], `lively-${label.replace(/\s+/g, "-").toLowerCase()}.png`, { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `My ${label} on Lively` });
        return;
      }
    } catch {
      return; // cancelled
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg("Saved the image. Post it to your Instagram story.");
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center" }}>
      <button className="btn primary" onClick={share}>Share my month</button>
      <span className="muted small">Makes a story-sized image for Instagram or anywhere else.</span>
      {msg && <span className="small">{msg}</span>}
    </div>
  );
}
