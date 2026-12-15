alter table players
  add column if not exists last_seen_at timestamptz;

create index if not exists players_last_seen_idx on players (last_seen_at desc nulls last);
