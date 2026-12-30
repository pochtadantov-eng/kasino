export type LeaderboardEntry = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  totalWon: number;
  updatedAt: string;
};

export const LEADERBOARD_DEFAULT_LIMIT = 10;
export const LEADERBOARD_MAX_LIMIT = 100;
