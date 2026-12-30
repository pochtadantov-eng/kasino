import { requirePlayer } from "@/lib/auth";
import { depositedTon, listRaffles, listTasks, syncDepositTickets } from "@/lib/rewards";
import type { RewardsData } from "@/lib/rewardsShared";

export async function GET() {
  const auth = await requirePlayer();
  if (!auth.ok) return auth.response;
  const deposited = await depositedTon(auth.player.id);
  const tickets = await syncDepositTickets(auth.player.id, deposited);
  const [raffles, tasks] = await Promise.all([
    listRaffles(auth.player.id, deposited),
    listTasks(auth.player.id, deposited),
  ]);
  const data: RewardsData = { tickets, raffles, tasks };
  return Response.json(data, { headers: { "cache-control": "private, no-store" } });
}
