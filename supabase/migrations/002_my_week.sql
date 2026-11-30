-- My Week: tasks/to-dos (dated or undated, optionally linked to an account or
-- prospect) and routine blocks. Private per user via RLS.
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  task_date date,
  type text not null default 'todo' check (type in ('visit','call','email','zoom','follow_up','line_sheet','admin','personal','todo')),
  duration_minutes int check (duration_minutes is null or duration_minutes between 1 and 1440),
  is_key_date boolean not null default false,
  done boolean not null default false,
  done_at timestamptz,
  account_id uuid references public.accounts(id) on delete set null,
  prospect_id uuid references public.prospects(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_owner_date_idx on public.tasks (owner_id, task_date);
create index tasks_account_idx on public.tasks (account_id);
create index tasks_prospect_idx on public.tasks (prospect_id);

create table public.routine_blocks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  label text not null,
  value text,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index routine_blocks_owner_idx on public.routine_blocks (owner_id, position);

create or replace function public.tg_touch() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
revoke execute on function public.tg_touch() from anon, public, authenticated;
create trigger tasks_touch before update on public.tasks for each row execute function public.tg_touch();

alter table public.tasks enable row level security;
alter table public.routine_blocks enable row level security;
create policy own_tasks on public.tasks for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_routine on public.routine_blocks for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.tasks, public.routine_blocks from anon;
