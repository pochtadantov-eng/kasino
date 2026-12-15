-- One on-chain transaction may credit at most one deposit.
create unique index if not exists ton_deposits_tx_hash_unique
  on ton_deposits (tx_hash)
  where tx_hash is not null;
