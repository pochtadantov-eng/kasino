-- who invited whom; the code is made when a player first asks for a link
alter table players add column if not exists ref_code text;
alter table players add column if not exists referrer_id text references players(id);
create unique index if not exists players_ref_code_idx on players (ref_code) where ref_code is not null;
create index if not exists players_referrer_idx on players (referrer_id) where referrer_id is not null;

-- one row per real deposit of an invited player
create table if not exists referral_earnings (
  ledger_id bigint primary key references ledger(id),
  referrer_id text not null references players(id),
  player_id text not null references players(id),
  deposit_ton numeric(18, 6) not null check (deposit_ton > 0),
  amount numeric(18, 6) not null check (amount > 0),
  created_at timestamptz not null
);
create index if not exists referral_earnings_referrer_idx on referral_earnings (referrer_id);

-- what the operator has paid out by hand
create table if not exists referral_payouts (
  id text primary key,
  player_id text not null references players(id),
  amount numeric(18, 6) not null check (amount > 0),
  paid_before numeric(18, 6) not null,
  created_at timestamptz not null default now(),
  -- two clicks at once see the same total, so only one of them is written
  unique (player_id, paid_before)
);
