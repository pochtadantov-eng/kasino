import { CasinoApp } from "@/components/CasinoApp";

/** Static shell — all interactive work is client-side. Avoids SSR capacity pressure. */
export default function Home() {
  return <CasinoApp />;
}
