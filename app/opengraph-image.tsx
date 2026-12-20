import { ImageResponse } from "next/og";
import fs from "node:fs/promises";
import path from "node:path";

export const alt = "learn.ai — understand AI by seeing it";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const font = (p: string) => fs.readFile(path.join(process.cwd(), "node_modules", p));

export default async function OG() {
  const [semibold, regular, serif] = await Promise.all([
    font("geist/dist/fonts/geist-sans/Geist-SemiBold.ttf"),
    font("geist/dist/fonts/geist-sans/Geist-Regular.ttf"),
    font("@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff"),
  ]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#08080a",
          color: "#f2f2ef",
          fontFamily: "Geist",
          backgroundImage: "radial-gradient(rgba(255,255,255,0.07) 1.5px, transparent 1.5px)",
          backgroundSize: "28px 28px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 44, fontWeight: 600 }}>
          <svg width="72" height="72" viewBox="0 0 32 32">
            <path d="M4 8 C 9 26, 23 26, 28 8" stroke="#f2f2ef" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <circle cx="16" cy="15.6" r="3.6" fill="#c6f65a" />
          </svg>
          <div style={{ display: "flex" }}>
            <span>learn</span>
            <span style={{ color: "#c6f65a" }}>.</span>
            <span>ai</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 104, fontWeight: 600, letterSpacing: -4, lineHeight: 1.02 }}>
            <span>Understand AI</span>
            <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
              <span>by</span>
              <span style={{ color: "#c6f65a", fontFamily: "Instrument Serif", fontWeight: 400, fontSize: 124, letterSpacing: -1 }}>seeing</span>
              <span>it.</span>
            </div>
          </div>
          <div style={{ fontSize: 34, color: "#b3b3bb", fontWeight: 400 }}>
            Interactive visuals, real Python, a project every chapter.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist", data: semibold, weight: 600, style: "normal" },
        { name: "Geist", data: regular, weight: 400, style: "normal" },
        { name: "Instrument Serif", data: serif, weight: 400, style: "normal" },
      ],
    },
  );
}
