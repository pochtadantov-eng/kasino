-- the Telegram avatar, shown in the rating
alter table players add column if not exists photo_url text;
