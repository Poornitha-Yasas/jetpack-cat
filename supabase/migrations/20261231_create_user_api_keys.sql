create table if not exists public.user_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('gemini', 'groq')),
  encrypted_key text not null,
  key_hint text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

create or replace function public.set_user_api_keys_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_user_api_keys_updated_at
  before update on public.user_api_keys
  for each row
  execute function public.set_user_api_keys_updated_at();

alter table public.user_api_keys enable row level security;

grant select, insert, update, delete on public.user_api_keys to authenticated;

create policy "Users can view their own API keys"
  on public.user_api_keys
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own API keys"
  on public.user_api_keys
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own API keys"
  on public.user_api_keys
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own API keys"
  on public.user_api_keys
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
