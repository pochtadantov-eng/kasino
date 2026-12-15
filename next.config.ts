import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  transpilePackages: ["@tonconnect/ui-react", "@tonconnect/ui", "@tonconnect/sdk", "@ton/core"],
};

export default nextConfig;
