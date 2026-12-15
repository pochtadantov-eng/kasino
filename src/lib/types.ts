export type Currency = "stars" | "ton";

export type Player = {
  id: string;
  telegram_id: string | null;
  username: string | null;
  display_name: string;
  stars_balance: string;
  ton_balance: string;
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
