-- Applied to the Supabase project "NOVA Trade" (ddhilzlkxmsgmggftwmy) on 5 Dec 2026.
-- The server secret is not stored here: only its sha256, in vegas.config (name = 'secret_sha256').
-- Vegas Games (vegas-games.vercel.app): account, balance, jackpot and settings records.
-- The data lives in a schema that the Data API does not expose; the site's server reaches it only
-- through the vegas_kv_* functions below, which require the server secret (its hash is in vegas.config).
create schema if not exists vegas;
revoke all on schema vegas from public, anon, authenticated;

create table if not exists vegas.kv (
  key text primary key,
  value text not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);
create table if not exists vegas.config (
  name text primary key,
  value text not null
);
alter table vegas.kv enable row level security;
alter table vegas.config enable row level security;
revoke all on all tables in schema vegas from public, anon, authenticated;

create or replace function vegas.check_secret(p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is null or not exists (
    select 1 from vegas.config
    where name = 'secret_sha256' and value = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;
revoke all on function vegas.check_secret(text) from public, anon, authenticated;

-- One record and its version (the version plays the role of an ETag).
create or replace function public.vegas_kv_get(p_secret text, p_key text)
returns table (value text, version bigint)
language plpgsql security definer set search_path = '' as $$
begin
  perform vegas.check_secret(p_secret);
  return query select k.value, k.version from vegas.kv k where k.key = p_key;
end $$;

-- Write. p_if_version: only if the stored version is still this one ("precondition" otherwise).
-- p_create: only if the key does not exist yet ("already exists" otherwise). Neither: overwrite.
create or replace function public.vegas_kv_put(p_secret text, p_key text, p_value text, p_if_version bigint default null, p_create boolean default false)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  perform vegas.check_secret(p_secret);
  if p_if_version is not null then
    update vegas.kv set value = p_value, version = version + 1, updated_at = now()
      where key = p_key and version = p_if_version returning version into v;
    if v is null then raise exception 'precondition failed' using errcode = 'P0001'; end if;
  elsif p_create then
    insert into vegas.kv (key, value) values (p_key, p_value) on conflict (key) do nothing returning version into v;
    if v is null then raise exception 'already exists' using errcode = 'P0001'; end if;
  else
    insert into vegas.kv (key, value) values (p_key, p_value)
      on conflict (key) do update set value = excluded.value, version = vegas.kv.version + 1, updated_at = now()
      returning version into v;
  end if;
  return v;
end $$;

-- Keys under a prefix, in order, after p_after.
create or replace function public.vegas_kv_list(p_secret text, p_prefix text, p_after text default null, p_limit int default 1000)
returns table (key text)
language plpgsql security definer set search_path = '' as $$
begin
  perform vegas.check_secret(p_secret);
  return query select k.key from vegas.kv k
    where left(k.key, length(p_prefix)) = p_prefix and (p_after is null or k.key > p_after)
    order by k.key limit least(greatest(p_limit, 1), 5000);
end $$;

revoke all on function public.vegas_kv_get(text, text) from public, authenticated;
revoke all on function public.vegas_kv_put(text, text, text, bigint, boolean) from public, authenticated;
revoke all on function public.vegas_kv_list(text, text, text, int) from public, authenticated;
grant execute on function public.vegas_kv_get(text, text) to anon;
grant execute on function public.vegas_kv_put(text, text, text, bigint, boolean) to anon;
grant execute on function public.vegas_kv_list(text, text, text, int) to anon;
