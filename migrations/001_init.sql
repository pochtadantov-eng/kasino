create table if not exists players (
  id text primary key,
  telegram_id bigint unique,
  username text,
  display_name text not null default 'Игрок',
  stars_balance numeric(18, 2) not null default 0 check (stars_balance >= 0),
  ton_balance numeric(18, 6) not null default 0 check (ton_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists bets (
  id bigserial primary key,
  player_id text not null references players(id),
  game text not null,
  currency text not null check (currency in ('stars', 'ton')),
  stake numeric(18, 6) not null check (stake > 0),
  payout numeric(18, 6) not null default 0,
  result jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists bets_player_created_idx on bets (player_id, created_at desc);

create table if not exists ledger (
  id bigserial primary key,
  player_id text not null references players(id),
  currency text not null check (currency in ('stars', 'ton')),
  amount numeric(18, 6) not null,
  kind text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ledger_player_created_idx on ledger (player_id, created_at desc);

create table if not exists star_invoices (
  id text primary key,
  player_id text not null references players(id),
  amount integer not null check (amount > 0),
  status text not null default 'pending',
  telegram_payment_charge_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
