import type { NextConfig } from "next";

/**
 * Content Security Policy (production only: dev needs eval for hot reload).
 * - Python runs in a Web Worker that loads Pyodide (and NumPy, Matplotlib) from jsDelivr,
 *   so that origin is allowed for scripts and fetches, plus WebAssembly compilation.
 * - 'unsafe-inline' scripts: Next.js streams page data in inline scripts, and the theme
 *   script must run before paint. Everything else stays first-party.
 */
const PYODIDE_CDN = "https://cdn.jsdelivr.net";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${PYODIDE_CDN}`,
  `connect-src 'self' ${PYODIDE_CDN}`,
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  ...(process.env.NODE_ENV === "production"
    ? [
        { key: "Content-Security-Policy", value: csp },
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
      ]
    : []),
];

const config: NextConfig = {
  // Lets a second dev server run side by side (NEXT_DIST_DIR=.next-2 npx next dev -p 3200).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Lesson MDX is read from disk at build time (all lesson pages are static).
  outputFileTracingIncludes: {
    "/learn/[chapter]/[lesson]": ["./content/**/*"],
    "/**": ["./drizzle/**/*"],
  },
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Native/wasm database drivers load at runtime, not bundled.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
};

export default config;
