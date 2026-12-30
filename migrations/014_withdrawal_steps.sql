-- how far the operator has got with an open request: 1 filed, 2 under review, 3 confirmed
alter table gift_withdrawals
  add column if not exists stage smallint not null default 1 check (stage between 1 and 3);

-- a player may take the request back
alter table gift_withdrawals drop constraint if exists gift_withdrawals_status_check;
alter table gift_withdrawals add constraint gift_withdrawals_status_check
  check (status in ('pending', 'sent', 'returned', 'cancelled'));
