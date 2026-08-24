/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Supabase Storage / demo screenshots will be served from remote hosts.
  // Add hostnames here as we wire up real audits (Step 3+).
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
  experimental: {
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
