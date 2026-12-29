create table if not exists gift_withdrawals (
  id text primary key,
  player_id text not null references players(id),
  gift_id text not null references player_gifts(id),
  status text not null default 'pending' check (status in ('pending', 'sent', 'returned')),
  wait_minutes integer not null check (wait_minutes > 0),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create unique index if not exists gift_withdrawals_open_idx
  on gift_withdrawals (gift_id)
  where status = 'pending';

create index if not exists gift_withdrawals_player_idx
  on gift_withdrawals (player_id, created_at desc);
