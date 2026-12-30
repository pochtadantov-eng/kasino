create table if not exists leaderboard (
  id text primary key,
  nickname text not null,
  avatar_url text,
  total_won numeric(18, 6) not null default 0 check (total_won >= 0),
  updated_at timestamptz not null default now()
);
create index if not exists leaderboard_total_won_idx on leaderboard (total_won desc, updated_at, id);
