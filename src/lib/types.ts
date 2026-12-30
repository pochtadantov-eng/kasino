export type Currency = "stars" | "ton";

export type Player = {
  id: string;
  telegram_id: string | null;
  username: string | null;
  display_name: string;
  stars_balance: string;
  ton_balance: string;
  blocked?: boolean;
  last_seen_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type AdminPlayerRow = {
  id: string;
  telegramId: number | null;
  username: string | null;
  displayName: string;
  stars: number;
  ton: number;
  online: boolean;
  blocked: boolean;
  lastSeenAt: string | null;
};

export type Wallet = {
  stars: number;
  ton: number;
};

export type SessionPlayer = {
  id: string;
  displayName: string;
  username: string | null;
  telegramId: number | null;
  demo: boolean;
  wallet: Wallet;
};
