-- Run once in the Supabase SQL editor.
create table if not exists kv (key text primary key, value jsonb not null default '{}', updated_at timestamptz default now());
-- RLS on with no policies: the public anon key can read nothing. Only the server (service-role key) can access it.
alter table kv enable row level security;
