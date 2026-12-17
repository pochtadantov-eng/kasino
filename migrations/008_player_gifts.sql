create table if not exists player_gifts (
  id text primary key,
  player_id text not null references players(id),
  slug text not null,
  name text not null,
  model text not null,
  nft_id integer not null,
  image_url text not null,
  multiplier numeric(18, 4) not null check (multiplier > 0),
  source text not null,
  sellable boolean not null default true,
  created_at timestamptz not null default now(),
  removed_at timestamptz
);

create index if not exists player_gifts_owner_idx
  on player_gifts (player_id, created_at desc)
  where removed_at is null;
