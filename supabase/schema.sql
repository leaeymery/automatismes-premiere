-- ============================================================
-- Automatismes · Première (EAM)
-- Schéma Supabase : profils, progressions et sécurité (RLS)
-- À coller dans Supabase -> SQL Editor -> Run
-- ============================================================

-- ---------- Table des profils : une ligne par compte ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  role text not null default 'student',
  created_at timestamptz not null default now()
);

-- ---------- Table des progressions : une ligne par élève ----------
create table if not exists public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- Fonction : l'utilisateur connecté est-il admin ? ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

-- ---------- Création automatique du profil à l'inscription ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'username', 'Élève')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Sécurité : chaque élève ne voit et ne modifie que sa ligne ----------
alter table public.profiles enable row level security;
alter table public.progress enable row level security;

drop policy if exists "profiles : lecture proprietaire ou admin" on public.profiles;
create policy "profiles : lecture proprietaire ou admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "progress : lecture proprietaire ou admin" on public.progress;
create policy "progress : lecture proprietaire ou admin" on public.progress
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "progress : insertion proprietaire" on public.progress;
create policy "progress : insertion proprietaire" on public.progress
  for insert with check (user_id = auth.uid());

drop policy if exists "progress : insertion par admin" on public.progress;
create policy "progress : insertion par admin" on public.progress
  for insert with check (public.is_admin());

drop policy if exists "progress : maj proprietaire" on public.progress;
create policy "progress : maj proprietaire" on public.progress
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "progress : maj par admin" on public.progress;
create policy "progress : maj par admin" on public.progress
  for update using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- Une fois ton propre compte créé dans l'application, promeus-le
-- administrateur avec (remplace "lea" par ton identifiant) :
--   update public.profiles set role = 'admin' where username = 'lea';
-- ============================================================
