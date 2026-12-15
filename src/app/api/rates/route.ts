import { adminPinConfigured, isAdminTelegramId } from "@/lib/admin";
import { requirePlayer } from "@/lib/auth";
import { getStarsTonRate } from "@/lib/rates";

export async function GET() {
  const rate = await getStarsTonRate();
  const auth = await requirePlayer();
  const isAdmin = auth.ok && isAdminTelegramId(auth.player.telegramId);
  return Response.json({
    rate,
    canSetBalance: isAdmin || adminPinConfigured(),
    isAdmin,
    adminPinGate: adminPinConfigured(),
  });
}
