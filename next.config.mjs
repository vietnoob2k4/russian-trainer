/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // The badge sat on top of the assistant; build and runtime errors still show.
  devIndicators: false,
  serverExternalPackages: ["mongodb"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};
export default nextConfig;
