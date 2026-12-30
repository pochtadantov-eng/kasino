-- tickets: the balance lives on the player so spending is one atomic update;
-- the journal explains where every ticket came from and makes grants idempotent
alter table players add column if not exists tickets integer not null default 0 check (tickets >= 0);

create table if not exists ticket_ledger (
  id bigserial primary key,
  player_id text not null references players(id),
  amount integer not null check (amount <> 0),
  kind text not null,
  ref text not null,
  created_at timestamptz not null default now(),
  unique (player_id, kind, ref)
);
create index if not exists ticket_ledger_player_idx on ticket_ledger (player_id, created_at desc);

create table if not exists raffles (
  id text primary key,
  kind text not null check (kind in ('weekly', 'vip')),
  title text not null,
  prize_slug text not null,
  prize_name text not null,
  min_level integer not null default 0,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'drawn')),
  winner_id text references players(id),
  drawn_at timestamptz,
  prize_granted boolean not null default false
);
create index if not exists raffles_open_idx on raffles (status, ends_at);

create table if not exists raffle_entries (
  raffle_id text not null references raffles(id),
  player_id text not null references players(id),
  tickets integer not null check (tickets > 0),
  primary key (raffle_id, player_id)
);

-- every upgrade, so tasks can be counted from what really happened
create table if not exists upgrade_log (
  id bigserial primary key,
  player_id text not null references players(id),
  source_ton numeric(18, 6) not null,
  target_ton numeric(18, 6) not null,
  chance numeric(8, 3) not null,
  win boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists upgrade_log_player_idx on upgrade_log (player_id, created_at desc);
