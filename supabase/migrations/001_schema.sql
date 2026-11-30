-- Wholesale AE Hub, Phase 1 schema. Every row belongs to one user (owner_id) and
-- Row Level Security restricts all access to that user.


-- ---------- Accounts ----------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_number text not null check (length(trim(account_number)) > 0),
  studio_name text,
  status text not null default 'new' check (status in ('active','new','prospect','inactive','high_potential')),
  category text,
  website text,
  instagram text,
  buyer_name text,
  buyer_email text,
  phone text,
  street text, city text, state text, zip text, country text default 'USA',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  geocode_status text not null default 'pending' check (geocode_status in ('pending','ok','failed','missing','manual')),
  geocode_note text,
  geocoded_address text,
  opened_on date,
  territory text,
  last_order_date date,
  last_contact_date date,
  notes text,
  converted_from_prospect_id uuid,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- The account number is the unique identifier (case-insensitive, per user).
create unique index accounts_owner_number_uq on public.accounts (owner_id, lower(trim(account_number)));
create index accounts_owner_status_idx on public.accounts (owner_id, status) where archived_at is null;

-- ---------- Prospects ----------
create table public.prospects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  studio_name text not null check (length(trim(studio_name)) > 0),
  website text, instagram text,
  contact_name text, contact_email text, phone text,
  street text, city text, state text, zip text, country text default 'USA',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  geocode_status text not null default 'pending' check (geocode_status in ('pending','ok','failed','missing','manual')),
  geocode_note text,
  geocoded_address text,
  category text,
  potential_value numeric(12,2),
  outreach_status text not null default 'not_contacted'
    check (outreach_status in ('not_contacted','contacted','in_conversation','meeting_scheduled','line_sheet_sent','not_interested','converted')),
  last_contact_date date,
  next_follow_up_date date,
  notes text,
  converted_account_id uuid references public.accounts(id) on delete set null,
  converted_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index prospects_owner_idx on public.prospects (owner_id) where archived_at is null;
alter table public.accounts add constraint accounts_converted_from_fk
  foreign key (converted_from_prospect_id) references public.prospects(id) on delete set null;

-- ---------- Contacts (additional contacts) ----------
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete cascade,
  prospect_id uuid references public.prospects(id) on delete cascade,
  name text not null,
  role text, email text, phone text, notes text,
  created_at timestamptz not null default now(),
  check (account_id is not null or prospect_id is not null)
);
create index contacts_account_idx on public.contacts (account_id);
create index contacts_prospect_idx on public.contacts (prospect_id);

-- ---------- Activities (timeline) ----------
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete cascade,
  prospect_id uuid references public.prospects(id) on delete set null,
  activity_date date not null default current_date,
  type text not null check (type in ('email','call','zoom','visit','line_sheet','feedback','note','system')),
  description text not null,
  next_step text,
  created_at timestamptz not null default now(),
  check (account_id is not null or prospect_id is not null)
);
create index activities_account_idx on public.activities (account_id, activity_date desc);
create index activities_prospect_idx on public.activities (prospect_id, activity_date desc);

-- ---------- Import history ----------
-- kind = 'accounts' now; Phase 2 adds 'orders' using the same table.
create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'accounts' check (kind in ('accounts','orders')),
  file_name text,
  column_mapping jsonb,
  total_rows int not null default 0,
  inserted int not null default 0,
  updated int not null default 0,
  unchanged int not null default 0,
  errors int not null default 0,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Triggers: updated_at + geocode status ----------
create or replace function public.tg_location_rules() returns trigger
language plpgsql set search_path = public as $$
declare
  addr_changed boolean;
  has_addr boolean := coalesce(nullif(trim(new.street),''), nullif(trim(new.city),''), nullif(trim(new.zip),'')) is not null;
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    if new.latitude is not null and new.longitude is not null then
      if new.geocode_status not in ('ok','manual') then new.geocode_status := 'manual'; end if;
    else
      new.latitude := null; new.longitude := null;
      new.geocode_status := case when has_addr then 'pending' else 'missing' end;
    end if;
    return new;
  end if;
  addr_changed := (new.street, new.city, new.state, new.zip, new.country)
                  is distinct from (old.street, old.city, old.state, old.zip, old.country);
  if addr_changed and new.latitude is not distinct from old.latitude
                  and new.longitude is not distinct from old.longitude then
    -- Address edited without new coordinates: drop old pin, re-geocode.
    new.latitude := null; new.longitude := null; new.geocoded_address := null; new.geocode_note := null;
    new.geocode_status := case when has_addr then 'pending' else 'missing' end;
  end if;
  return new;
end $$;

create trigger accounts_location before insert or update on public.accounts
  for each row execute function public.tg_location_rules();
create trigger prospects_location before insert or update on public.prospects
  for each row execute function public.tg_location_rules();

-- ---------- Row Level Security ----------
alter table public.accounts enable row level security;
alter table public.prospects enable row level security;
alter table public.contacts enable row level security;
alter table public.activities enable row level security;
alter table public.import_batches enable row level security;

create policy own_accounts on public.accounts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_prospects on public.prospects for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_contacts on public.contacts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_activities on public.activities for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_imports on public.import_batches for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

revoke all on all tables in schema public from anon;

-- ---------- Import RPC ----------
-- p_rows: array of normalised account objects (blank fields already removed).
-- Existing accounts (matched by account number) are updated field-by-field;
-- blank values never overwrite stored data and the account number is never changed.
create or replace function public.import_accounts(p_rows jsonb, p_file_name text, p_mapping jsonb, p_total_rows int, p_errors jsonb default '[]')
returns public.import_batches
language plpgsql security invoker set search_path = public as $$
declare
  r jsonb; num text; ex public.accounts; v_ins int := 0; v_upd int := 0; v_same int := 0;
  details jsonb := '[]'; b public.import_batches; uid uuid := auth.uid();
  f text; before_row jsonb; after_row jsonb;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    num := nullif(trim(r->>'account_number'), '');
    if num is null then continue; end if;
    select * into ex from public.accounts a where a.owner_id = uid and lower(trim(a.account_number)) = lower(num) for update;
    if found then
      before_row := to_jsonb(ex);
      update public.accounts a set
        studio_name = coalesce(nullif(trim(r->>'studio_name'),''), a.studio_name),
        status = coalesce(nullif(r->>'status',''), a.status),
        category = coalesce(nullif(trim(r->>'category'),''), a.category),
        website = coalesce(nullif(trim(r->>'website'),''), a.website),
        instagram = coalesce(nullif(trim(r->>'instagram'),''), a.instagram),
        buyer_name = coalesce(nullif(trim(r->>'buyer_name'),''), a.buyer_name),
        buyer_email = coalesce(nullif(trim(r->>'buyer_email'),''), a.buyer_email),
        phone = coalesce(nullif(trim(r->>'phone'),''), a.phone),
        street = coalesce(nullif(trim(r->>'street'),''), a.street),
        city = coalesce(nullif(trim(r->>'city'),''), a.city),
        state = coalesce(nullif(trim(r->>'state'),''), a.state),
        zip = coalesce(nullif(trim(r->>'zip'),''), a.zip),
        country = coalesce(nullif(trim(r->>'country'),''), a.country),
        latitude = coalesce((r->>'latitude')::float8, a.latitude),
        longitude = coalesce((r->>'longitude')::float8, a.longitude),
        geocode_status = case when r ? 'latitude' and r ? 'longitude' then 'manual' else a.geocode_status end,
        opened_on = coalesce((nullif(r->>'opened_on',''))::date, a.opened_on),
        territory = coalesce(nullif(trim(r->>'territory'),''), a.territory),
        last_order_date = coalesce((nullif(r->>'last_order_date',''))::date, a.last_order_date),
        last_contact_date = coalesce((nullif(r->>'last_contact_date',''))::date, a.last_contact_date),
        notes = coalesce(nullif(trim(r->>'notes'),''), a.notes)
      where a.id = ex.id
      returning to_jsonb(a.*) into after_row;
      if (before_row - 'updated_at' - 'geocode_status') = (after_row - 'updated_at' - 'geocode_status') then
        v_same := v_same + 1;
      else
        v_upd := v_upd + 1;
        details := details || jsonb_build_object('account_number', ex.account_number, 'action', 'updated');
      end if;
    else
      insert into public.accounts (account_number, studio_name, status, category, website, instagram, buyer_name,
        buyer_email, phone, street, city, state, zip, country, latitude, longitude, opened_on, territory,
        last_order_date, last_contact_date, notes)
      values (num, nullif(trim(r->>'studio_name'),''), coalesce(nullif(r->>'status',''),'active'),
        nullif(trim(r->>'category'),''), nullif(trim(r->>'website'),''), nullif(trim(r->>'instagram'),''),
        nullif(trim(r->>'buyer_name'),''), nullif(trim(r->>'buyer_email'),''), nullif(trim(r->>'phone'),''),
        nullif(trim(r->>'street'),''), nullif(trim(r->>'city'),''), nullif(trim(r->>'state'),''),
        nullif(trim(r->>'zip'),''), coalesce(nullif(trim(r->>'country'),''),'USA'),
        (r->>'latitude')::float8, (r->>'longitude')::float8,
        (nullif(r->>'opened_on',''))::date, nullif(trim(r->>'territory'),''),
        (nullif(r->>'last_order_date',''))::date, (nullif(r->>'last_contact_date',''))::date, nullif(trim(r->>'notes'),''));
      v_ins := v_ins + 1;
      details := details || jsonb_build_object('account_number', num, 'action', 'inserted');
    end if;
  end loop;
  insert into public.import_batches (kind, file_name, column_mapping, total_rows, inserted, updated, unchanged, errors, details)
  values ('accounts', p_file_name, p_mapping, p_total_rows, v_ins, v_upd, v_same, jsonb_array_length(coalesce(p_errors,'[]')),
          jsonb_build_object('changes', details, 'errors', coalesce(p_errors,'[]')))
  returning * into b;
  return b;
end $$;

-- ---------- Convert prospect -> account ----------
create or replace function public.convert_prospect(p_prospect_id uuid, p_account_number text, p_status text default 'new')
returns uuid language plpgsql security invoker set search_path = public as $$
declare p public.prospects; new_id uuid; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into p from public.prospects where id = p_prospect_id and owner_id = uid for update;
  if not found then raise exception 'Prospect not found'; end if;
  if p.converted_account_id is not null then raise exception 'Prospect already converted'; end if;
  if exists (select 1 from public.accounts where owner_id = uid and lower(trim(account_number)) = lower(trim(p_account_number))) then
    raise exception 'Account number % already exists', p_account_number using errcode = '23505';
  end if;
  insert into public.accounts (account_number, studio_name, status, category, website, instagram, buyer_name, buyer_email,
    phone, street, city, state, zip, country, latitude, longitude, geocode_status, geocoded_address, opened_on,
    last_contact_date, notes, converted_from_prospect_id)
  values (trim(p_account_number), p.studio_name, coalesce(p_status,'new'), p.category, p.website, p.instagram, p.contact_name,
    p.contact_email, p.phone, p.street, p.city, p.state, p.zip, p.country, p.latitude, p.longitude,
    case when p.latitude is not null then 'ok' else p.geocode_status end, p.geocoded_address, current_date,
    p.last_contact_date, p.notes, p.id)
  returning id into new_id;
  -- Keep history: activities and contacts now also belong to the account.
  update public.activities set account_id = new_id where prospect_id = p.id;
  update public.contacts set account_id = new_id where prospect_id = p.id;
  insert into public.activities (account_id, prospect_id, type, description)
  values (new_id, p.id, 'system', 'Converted from prospect' ||
    case when p.potential_value is not null then ' (potential value $' || p.potential_value || ')' else '' end);
  update public.prospects set converted_account_id = new_id, converted_at = now(), outreach_status = 'converted' where id = p.id;
  return new_id;
end $$;

revoke execute on function public.import_accounts(jsonb, text, jsonb, int, jsonb) from anon, public;
revoke execute on function public.convert_prospect(uuid, text, text) from anon, public;
grant execute on function public.import_accounts(jsonb, text, jsonb, int, jsonb) to authenticated;
grant execute on function public.convert_prospect(uuid, text, text) to authenticated;
-- Private access: only emails on this allowlist can create a login.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.allowed_emails (email text primary key);

create or replace function private.enforce_signup_allowlist() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.allowed_emails where lower(email) = lower(new.email)) then
    raise exception 'Sign-ups are restricted for this CRM';
  end if;
  return new;
end $$;

create trigger enforce_signup_allowlist before insert on auth.users
  for each row execute function private.enforce_signup_allowlist();
-- Seed with: insert into private.allowed_emails values ('you@example.com');
