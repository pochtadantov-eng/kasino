import { adminPinConfigured, isAdminTelegramId } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { getStarsTonRate } from "@/lib/rates";

export async function GET() {
  const rate = await getStarsTonRate();
  const auth = await requirePlayer();
  const isAdmin = auth.ok && isAdminTelegramId(auth.player.telegramId);
  const pinGate =
    auth.ok &&
    adminPinConfigured() &&
    !auth.demo &&
    auth.player.telegramId != null;
  return Response.json({
    rate,
    canSetBalance: isAdmin || pinGate,
    isAdmin,
    adminPinGate: pinGate,
  });
}
