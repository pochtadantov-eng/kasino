alter table star_invoices
  add column if not exists telegram_user_id bigint;

create index if not exists star_invoices_telegram_user_pending_idx
  on star_invoices (telegram_user_id, status);
