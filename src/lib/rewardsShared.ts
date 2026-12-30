export type RaffleDto = {
  id: string;
  kind: "weekly" | "vip";
  title: string;
  prize: { slug: string; name: string; ton: number | null };
  minLevel: number;
  /** The asking player's level is below minLevel. */
  locked: boolean;
  endsAt: number;
  status: "open" | "drawn";
  totalTickets: number;
  participants: number;
  myTickets: number;
  /** Percent, from the tickets as they stand now. */
  myChance: number;
  won: boolean;
  /** An anonymous tag of the winner; names are never shown. */
  winnerTag: string | null;
};

export type TaskDto = {
  id: string;
  title: string;
  text: string;
  reward: number;
  target: number;
  progress: number;
  claimed: boolean;
};

export type RewardsData = {
  tickets: number;
  raffles: RaffleDto[];
  tasks: TaskDto[];
};

export type ProfileData = {
  name: string;
  deposited: number;
  wagered: number;
  won: number;
  bets: number;
  withdrawnGifts: number;
  pendingWithdrawals: number;
  tickets: number;
  nextTicketsIn: number;
  isAdmin: boolean;
  playbonus: { pending: number; rate: number; open: boolean };
};
