import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  allowedDevOrigins: [
    "preview-chat-97967360-1967-4ade-ab9a-f6640803b4eb.space-z.ai",
    "192.168.1.170",
    "100.104.232.54",
  ],
  async rewrites() {
    /* Backend FastAPI dei video. JARVIS_BACKEND_URL resta accettato per compatibilità:
       la chat ha una variabile sua (JARVIS_CHAT_URL), così impostare questa non la sposta. */
    const backend = process.env.JARVIS_VIDEO_API_URL ?? process.env.JARVIS_BACKEND_URL ?? "http://127.0.0.1:8000";
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backend}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
