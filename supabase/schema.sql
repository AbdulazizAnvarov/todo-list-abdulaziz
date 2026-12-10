-- Personal Productivity OS — Supabase / PostgreSQL schema
-- Run this in the Supabase SQL editor (or via `supabase db push`).
--
-- Auth: Supabase Auth (auth.users). All rows are isolated per user with RLS.
-- The Next.js app can use the anon key + a user JWT so RLS is enforced per request,
-- or the service-role key server-side (bypasses RLS, keep it secret).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name text not null,
  timezone text not null default 'Asia/Tashkent',
  avatar_color text not null default '#2dd4bf',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_email_idx on public.profiles (email);

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '',
  category text not null default 'Other'
    check (category in ('University','Cybersecurity','Personal Projects','English Learning',
                        'Health & Fitness','Personal Development','Other')),
  priority text not null default 'medium' check (priority in ('critical','high','medium','low')),
  status text not null default 'not_started'
    check (status in ('not_started','in_progress','completed','blocked')),
  start_date date,
  due_date date,
  estimated_hours numeric check (estimated_hours is null or estimated_hours >= 0),
  actual_hours numeric check (actual_hours is null or actual_hours >= 0),
  completed_at timestamptz,
  tags jsonb not null default '[]'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_due_after_start check (due_date is null or start_date is null or due_date >= start_date)
);

create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date);
create index if not exists tasks_user_status_idx on public.tasks (user_id, status);
create index if not exists tasks_user_updated_idx on public.tasks (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- habits + completions
-- ---------------------------------------------------------------------------
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  icon text not null default '✓',
  color text not null default '#2dd4bf',
  target_per_week integer not null default 7 check (target_per_week between 1 and 7),
  archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists habits_user_idx on public.habits (user_id, archived, sort_order);

create table if not exists public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, date)
);

create index if not exists completions_user_date_idx on public.habit_completions (user_id, date);
create index if not exists completions_habit_idx on public.habit_completions (habit_id, date);

-- ---------------------------------------------------------------------------
-- goals + milestones
-- ---------------------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '',
  category text not null default 'Personal Development',
  period text not null default 'monthly'
    check (period in ('daily','weekly','monthly','yearly','long_term')),
  start_date date not null,
  target_date date,
  priority text not null default 'medium' check (priority in ('critical','high','medium','low')),
  current_value numeric not null default 0 check (current_value >= 0),
  target_value numeric not null default 100 check (target_value > 0),
  status text not null default 'active' check (status in ('active','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists goals_user_idx on public.goals (user_id, status, period);

create table if not exists public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  due_date date,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists milestones_goal_idx on public.goal_milestones (goal_id, sort_order);

-- ---------------------------------------------------------------------------
-- daily check-ins
-- ---------------------------------------------------------------------------
create table if not exists public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  mood integer check (mood is null or mood between 1 and 5),
  energy integer check (energy is null or energy between 1 and 5),
  stress integer check (stress is null or stress between 1 and 5),
  sleep_hours numeric check (sleep_hours is null or sleep_hours >= 0),
  sleep_quality integer check (sleep_quality is null or sleep_quality between 1 and 5),
  reflection text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date)
);

create index if not exists checkins_user_date_idx on public.daily_checkins (user_id, date);

-- ---------------------------------------------------------------------------
-- preferences
-- ---------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark','light','system')),
  notifications boolean not null default true,
  week_starts_on text not null default 'monday' check (week_starts_on in ('monday','sunday')),
  gemini_model text not null default 'gemini-2.5-flash',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tasks_updated_at on public.tasks;
create trigger tasks_updated_at before update on public.tasks
for each row execute function public.set_updated_at();

drop trigger if exists habits_updated_at on public.habits;
create trigger habits_updated_at before update on public.habits
for each row execute function public.set_updated_at();

drop trigger if exists goals_updated_at on public.goals;
create trigger goals_updated_at before update on public.goals
for each row execute function public.set_updated_at();

drop trigger if exists checkins_updated_at on public.daily_checkins;
create trigger checkins_updated_at before update on public.daily_checkins
for each row execute function public.set_updated_at();

drop trigger if exists prefs_updated_at on public.user_preferences;
create trigger prefs_updated_at before update on public.user_preferences
for each row execute function public.set_updated_at();

-- Profile row is created automatically when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security — every table is only readable/writable by its owner
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.habits enable row level security;
alter table public.habit_completions enable row level security;
alter table public.goals enable row level security;
alter table public.goal_milestones enable row level security;
alter table public.daily_checkins enable row level security;
alter table public.user_preferences enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "tasks_select_own" on public.tasks
  for select using (auth.uid() = user_id);
create policy "tasks_insert_own" on public.tasks
  for insert with check (auth.uid() = user_id);
create policy "tasks_update_own" on public.tasks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tasks_delete_own" on public.tasks
  for delete using (auth.uid() = user_id);

create policy "habits_select_own" on public.habits
  for select using (auth.uid() = user_id);
create policy "habits_insert_own" on public.habits
  for insert with check (auth.uid() = user_id);
create policy "habits_update_own" on public.habits
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "habits_delete_own" on public.habits
  for delete using (auth.uid() = user_id);

create policy "completions_select_own" on public.habit_completions
  for select using (auth.uid() = user_id);
create policy "completions_insert_own" on public.habit_completions
  for insert with check (auth.uid() = user_id);
create policy "completions_delete_own" on public.habit_completions
  for delete using (auth.uid() = user_id);

create policy "goals_select_own" on public.goals
  for select using (auth.uid() = user_id);
create policy "goals_insert_own" on public.goals
  for insert with check (auth.uid() = user_id);
create policy "goals_update_own" on public.goals
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "goals_delete_own" on public.goals
  for delete using (auth.uid() = user_id);

create policy "milestones_select_own" on public.goal_milestones
  for select using (auth.uid() = user_id);
create policy "milestones_insert_own" on public.goal_milestones
  for insert with check (auth.uid() = user_id);
create policy "milestones_update_own" on public.goal_milestones
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "milestones_delete_own" on public.goal_milestones
  for delete using (auth.uid() = user_id);

create policy "checkins_select_own" on public.daily_checkins
  for select using (auth.uid() = user_id);
create policy "checkins_insert_own" on public.daily_checkins
  for insert with check (auth.uid() = user_id);
create policy "checkins_update_own" on public.daily_checkins
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "checkins_delete_own" on public.daily_checkins
  for delete using (auth.uid() = user_id);

create policy "prefs_select_own" on public.user_preferences
  for select using (auth.uid() = user_id);
create policy "prefs_insert_own" on public.user_preferences
  for insert with check (auth.uid() = user_id);
create policy "prefs_update_own" on public.user_preferences
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- revoke public access ( Supabase sets a generous default for authenticated roles )
revoke all on public.profiles from anon;
revoke all on public.tasks from anon;
revoke all on public.habits from anon;
revoke all on public.habit_completions from anon;
revoke all on public.goals from anon;
revoke all on public.goal_milestones from anon;
revoke all on public.daily_checkins from anon;
revoke all on public.user_preferences from anon;
