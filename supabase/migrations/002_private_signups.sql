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
