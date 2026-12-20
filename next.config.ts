import type { NextConfig } from "next";

const config: NextConfig = {
  // Lesson MDX is read from disk at build time (all lesson pages are static).
  outputFileTracingIncludes: {
    "/learn/[chapter]/[lesson]": ["./content/**/*"],
  },
  poweredByHeader: false,
};

export default config;
