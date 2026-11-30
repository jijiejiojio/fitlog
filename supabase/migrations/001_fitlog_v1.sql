-- FitLog V1.0 · 在 Supabase Dashboard 的 SQL Editor 中执行。
-- 仅包含已确认范围：动作库、训练、训练动作、训练组与本地草稿。
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  unit text not null default 'kg' check (unit in ('kg', 'lb')),
  draft jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.exercises (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  muscle_group text not null check (muscle_group in ('胸部','背部','肩部','腿部','二头肌','三头肌','核心')),
  equipment text not null,
  icon text,
  has_media boolean not null default false,
  previous_hint text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.workouts (
  id text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  performed_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.workout_exercises (
  id text primary key,
  workout_id text not null references public.workouts(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  exercise_id text,
  exercise_name text not null,
  position integer not null check (position >= 0),
  unique (workout_id, position)
);
create table if not exists public.workout_sets (
  id text primary key,
  workout_id text not null references public.workouts(id) on delete cascade,
  workout_exercise_id text not null references public.workout_exercises(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  position integer not null check (position >= 0),
  weight_kg numeric(8,2) not null check (weight_kg >= 0 and weight_kg <= 2000),
  reps integer not null check (reps between 1 and 1000),
  rpe smallint check (rpe between 1 and 10),
  unique (workout_exercise_id, position)
);
create index if not exists workouts_owner_date_idx on public.workouts(owner_id, performed_on desc);
create index if not exists exercises_owner_name_idx on public.exercises(owner_id, name);
create index if not exists workout_sets_owner_idx on public.workout_sets(owner_id);

-- 自动刷新修改时间。
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists exercises_updated_at on public.exercises;
create trigger exercises_updated_at before update on public.exercises for each row execute function public.set_updated_at();
drop trigger if exists workouts_updated_at on public.workouts;
create trigger workouts_updated_at before update on public.workouts for each row execute function public.set_updated_at();

-- RLS: 当前匿名/登录用户只能访问 owner_id = auth.uid() 的自己的记录。
alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sets enable row level security;
create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own exercises" on public.exercises for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own workouts" on public.workouts for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own workout exercises" on public.workout_exercises for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own workout sets" on public.workout_sets for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- 浏览器客户端需要这些最小权限；service_role 不应出现在前端或仓库中。
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.exercises, public.workouts, public.workout_exercises, public.workout_sets to authenticated;
