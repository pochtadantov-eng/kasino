"use client";

import { TonConnectUIProvider } from "@tonconnect/ui-react";

const MANIFEST =
  typeof window !== "undefined"
    ? `${window.location.origin}/tonconnect-manifest.json`
    : "https://kasino-virid.vercel.app/tonconnect-manifest.json";

export function Providers({ children }: { children: React.ReactNode }) {
  return <TonConnectUIProvider manifestUrl={MANIFEST}>{children}</TonConnectUIProvider>;
}
