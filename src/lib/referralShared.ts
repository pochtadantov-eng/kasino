/** Share of each deposit of an invited player that the inviter earns. */
export const REFERRAL_PERCENT = 5;

export type ReferralStats = {
  invited: number;
  /** TON deposited by the invited players. */
  deposits: number;
  earned: number;
  paid: number;
  owed: number;
};

export type ReferralInfo = ReferralStats & {
  /** Null until the player has made one. */
  link: string | null;
};

export type AdminReferrer = ReferralStats & {
  playerId: string;
  username: string | null;
  displayName: string;
  telegramId: number;
};
