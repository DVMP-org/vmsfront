/** @type {import('next').NextConfig} */
const localBaseDomain = process.env.NEXT_PUBLIC_BASE_DOMAIN || "localhost";
const nextConfig = {
  distDir: process.env.VMS_NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  trailingSlash: true,
  output: "standalone",
  outputFileTracingRoot: __dirname,
  transpilePackages: ["@dvmp-org/api-client", "@dvmp-org/ui"],
  images: {
    domains: [
      "localhost",
      "storage.googleapis.com",
      "enfoldapi.to",
      "vmscore.vercel.app",
    ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "enfoldapi.to",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "vmscore.vercel.app",
        port: "",
        pathname: "/**",
      },
    ],
  },
  // Allow dev origins for cross-origin requests in development (hostnames only, no protocol or port)
  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    "192.168.100.20",
    "*.localhost",
    localBaseDomain,
    `*.${localBaseDomain}`,
    "enfold.to",
    "*.enfoldapi.to",
  ],
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "date-fns",
      "recharts",
      "framer-motion",
      "@fortawesome/fontawesome-free",
    ],
  },
  async rewrites() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://enfoldapi.to";
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
  webpack(config) {
    // Workspace exports use Node ESM `.js` specifiers for their emitted files.
    // In development Next selects the TypeScript source condition instead, so
    // Webpack must map those `.js` imports back to the matching TypeScript file.
    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      ".js": [".ts", ".tsx", ".js"],
    };
    return config;
  },
};

module.exports = nextConfig;
