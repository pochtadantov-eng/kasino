-- A deposit is paid in TON or in USDT. The balance is always credited in TON
-- (amount); asset_amount keeps the USDT that was asked for and then received.
alter table ton_deposits add column if not exists asset text not null default 'ton';
alter table ton_deposits add column if not exists asset_amount numeric(18, 6);
