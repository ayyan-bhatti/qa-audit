const CSP = [
  "default-src 'self'",
  // Next.js ships inline hydration data and this app uses inline styles
  // (the 3D hero) — 'unsafe-inline' is the pragmatic middle ground short of
  // a full nonce-based rework. Still blocks the actually dangerous case: an
  // XSS payload loading a script from an attacker-controlled domain.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  // Report screenshots are inline base64; Supabase Storage is the only
  // remote image host (see images.remotePatterns below).
  "img-src 'self' data: https://*.supabase.co",
  "font-src 'self' data:",
  // react-three/drei's <Environment preset="studio"> fetches its HDR map at
  // runtime — githack.com redirects to raw.githubusercontent.com, and that's
  // the host actually visible to CSP enforcement. Verified live; the source
  // constant alone (raw.githack.com) was NOT enough.
  "connect-src 'self' https://raw.githack.com https://raw.githubusercontent.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Don't advertise the framework to anyone probing for framework-specific CVEs.
  poweredByHeader: false,
  // Supabase Storage / demo screenshots will be served from remote hosts.
  // Add hostnames here as we wire up real audits (Step 3+).
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
    ];
  },
  experimental: {
    // instrumentation.ts defaults to OFF in this Next version — without this
    // flag its register() (the global uncaughtException/unhandledRejection
    // handlers) would silently never run.
    instrumentationHook: true,
    // Ensure the OG font ships with the serverless bundle for the image route.
    outputFileTracingIncludes: {
      "/report/[id]/opengraph-image": ["./assets/og/**"],
    },
    /**
     * Lighthouse and chrome-launcher must NOT be bundled by webpack. Lighthouse
     * is ESM-only with a large dynamic module graph (configs, locale files,
     * gatherers loaded by path) that webpack can't statically trace — bundling
     * it produces a server chunk that fails at runtime. Marking them external
     * leaves them as real node_modules requires, which is what they expect.
     */
    serverComponentsExternalPackages: ["lighthouse", "chrome-launcher"],
  },
};

export default nextConfig;
