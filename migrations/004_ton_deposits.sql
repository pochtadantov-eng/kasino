create table if not exists ton_deposits (
  id text primary key,
  player_id text not null references players(id),
  amount numeric(18, 6) not null check (amount > 0),
  memo text not null unique,
  status text not null default 'pending',
  tx_hash text,
  from_address text,
  created_at timestamptz not null default now(),
  credited_at timestamptz
);

create index if not exists ton_deposits_player_created_idx
  on ton_deposits (player_id, created_at desc);
