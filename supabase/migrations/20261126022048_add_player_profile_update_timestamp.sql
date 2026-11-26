-- The legacy account migration attached a timestamp trigger after its conditional
-- players definition left the cloud-save profile table in place. Keep the
-- timestamp null until the first recorded profile update.
alter table public.players add column if not exists updated_at timestamptz;
