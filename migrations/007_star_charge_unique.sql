-- One Telegram payment charge can settle at most one invoice.
create unique index if not exists star_invoices_charge_id_uidx
  on star_invoices (telegram_payment_charge_id)
  where telegram_payment_charge_id is not null;
