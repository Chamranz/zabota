import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // nodemailer содержит динамические require — оставляем его вне бандла Next.
  serverExternalPackages: ["nodemailer"],
};

export default nextConfig;
