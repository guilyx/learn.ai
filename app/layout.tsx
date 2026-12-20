import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "learn.ai — understand AI by seeing and building it", template: "%s · learn.ai" },
  description:
    "A visual, hands-on journey through AI. From 'what is a model?' to transformers and LLMs, with interactive visuals, practice and a project at the end of every chapter.",
  openGraph: {
    title: "learn.ai",
    description: "Understand AI by seeing it, playing with it and building it.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f9f4ea",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
