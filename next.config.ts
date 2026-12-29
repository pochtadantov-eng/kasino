import type { NextConfig } from "next";
import { CLOSED } from "./src/lib/closedGames";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  transpilePackages: ["@tonconnect/ui-react", "@tonconnect/ui", "@tonconnect/sdk", "@ton/core"],
  // The rocket is a static page, so closing it also means not serving it.
  redirects: async () =>
    CLOSED.rocket
      ? [{ source: "/nova_flight_v4.html", destination: "/", permanent: false }]
      : [],
};

export default nextConfig;
