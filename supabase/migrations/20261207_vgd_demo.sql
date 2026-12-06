-- Vegas Games demo (vegas-games-demo.vercel.app) and its admin panel.
-- Applied to the Supabase project "NOVA Trade". Private schema "vgd"; the Data API reaches it only
-- through public.vgd_call, which checks the server secret (only its sha256 is stored, in vgd.config).
create schema if not exists vgd;
revoke all on schema vgd from public, anon, authenticated;

create table if not exists vgd.config (name text primary key, value text not null);

-- JSON documents by collection: players, admins, sessions, settings.
create table if not exists vgd.docs (
  col text not null,
  id text not null,
  data jsonb not null,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists docs_col_updated on vgd.docs (col, updated_at desc);

-- Play and money events, for history and reports.
create table if not exists vgd.events (
  id bigserial primary key,
  at timestamptz not null default now(),
  kind text not null,            -- spin, credit, bonus, jackpot, gamble, buy, wheel, mission, admin_adjust, register
  username text,
  game text,
  stake numeric(14,2) not null default 0,
  win numeric(14,2) not null default 0,
  amount numeric(14,2) not null default 0,
  meta jsonb not null default '{}'
);
create index if not exists events_user_at on vgd.events (username, at desc);
create index if not exists events_at on vgd.events (at desc);
create index if not exists events_kind_at on vgd.events (kind, at desc);

-- What admins did.
create table if not exists vgd.audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  admin text not null,
  role text not null,
  action text not null,
  target text,
  detail jsonb not null default '{}'
);
create index if not exists audit_at on vgd.audit (at desc);

alter table vgd.config enable row level security;
alter table vgd.docs enable row level security;
alter table vgd.events enable row level security;
alter table vgd.audit enable row level security;
revoke all on all tables in schema vgd from public, anon, authenticated;
revoke all on all sequences in schema vgd from public, anon, authenticated;

create or replace function public.vgd_call(p_secret text, p_op text, p_args jsonb default '{}')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a jsonb := coalesce(p_args, '{}');
  v bigint; r jsonb; total bigint;
  d_from timestamptz; d_to timestamptz;
begin
  if p_secret is null or not exists (
    select 1 from vgd.config where name = 'secret_sha256' and value = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_op = 'get' then
    select jsonb_build_object('data', d.data, 'version', d.version) into r
      from vgd.docs d where d.col = a->>'col' and d.id = a->>'id';
    return r;

  elsif p_op = 'put' then
    if a ? 'if_version' and a->'if_version' <> 'null'::jsonb then
      update vgd.docs set data = a->'data', version = version + 1, updated_at = now()
        where col = a->>'col' and id = a->>'id' and version = (a->>'if_version')::bigint returning version into v;
      if v is null then raise exception 'precondition failed' using errcode = 'P0001'; end if;
    elsif coalesce((a->>'create')::boolean, false) then
      insert into vgd.docs (col, id, data) values (a->>'col', a->>'id', a->'data')
        on conflict (col, id) do nothing returning version into v;
      if v is null then raise exception 'already exists' using errcode = 'P0001'; end if;
    else
      insert into vgd.docs (col, id, data) values (a->>'col', a->>'id', a->'data')
        on conflict (col, id) do update set data = excluded.data, version = vgd.docs.version + 1, updated_at = now()
        returning version into v;
    end if;
    return to_jsonb(v);

  elsif p_op = 'del' then
    delete from vgd.docs where col = a->>'col' and id = a->>'id';
    return 'true'::jsonb;

  elsif p_op = 'list' then
    -- a: col, q (search in id / email / display), sort (updated|created|id|balance|vip), limit, offset
    select count(*) into total from vgd.docs d
      where d.col = a->>'col'
        and (coalesce(a->>'q', '') = '' or d.id ilike '%' || (a->>'q') || '%'
             or d.data->>'email' ilike '%' || (a->>'q') || '%' or d.data->>'display' ilike '%' || (a->>'q') || '%');
    select coalesce(jsonb_agg(x), '[]') into r from (
      select jsonb_build_object('id', d.id, 'data', d.data, 'version', d.version, 'created_at', d.created_at, 'updated_at', d.updated_at) x
      from vgd.docs d
      where d.col = a->>'col'
        and (coalesce(a->>'q', '') = '' or d.id ilike '%' || (a->>'q') || '%'
             or d.data->>'email' ilike '%' || (a->>'q') || '%' or d.data->>'display' ilike '%' || (a->>'q') || '%')
      order by
        case when a->>'sort' = 'balance' then coalesce((d.data->>'cash')::numeric, 0) + coalesce((d.data->>'bonus')::numeric, 0) end desc nulls last,
        case when a->>'sort' = 'vip' then (d.data->>'vip')::numeric end desc nulls last,
        case when a->>'sort' = 'id' then d.id end asc,
        case when a->>'sort' = 'created' then d.created_at end desc,
        d.updated_at desc
      limit least(greatest(coalesce((a->>'limit')::int, 50), 1), 500) offset greatest(coalesce((a->>'offset')::int, 0), 0)
    ) s;
    return jsonb_build_object('total', total, 'rows', r);

  elsif p_op = 'expire_sessions' then
    delete from vgd.docs where col = 'sess' and (data->>'exp')::bigint < (extract(epoch from now()) * 1000)::bigint;
    return 'true'::jsonb;

  elsif p_op = 'events_add' then
    insert into vgd.events (kind, username, game, stake, win, amount, meta)
      select e->>'kind', e->>'username', e->>'game', coalesce((e->>'stake')::numeric, 0), coalesce((e->>'win')::numeric, 0),
             coalesce((e->>'amount')::numeric, 0), coalesce(e->'meta', '{}')
      from jsonb_array_elements(a->'rows') e;
    return 'true'::jsonb;

  elsif p_op = 'events' then
    select coalesce(jsonb_agg(x), '[]') into r from (
      select jsonb_build_object('id', e.id, 'at', e.at, 'kind', e.kind, 'username', e.username, 'game', e.game,
        'stake', e.stake, 'win', e.win, 'amount', e.amount, 'meta', e.meta) x
      from vgd.events e
      where (a->>'username' is null or e.username = a->>'username')
        and (a->>'kind' is null or e.kind = a->>'kind')
        and (a->>'game' is null or e.game = a->>'game')
        and (a->>'before' is null or e.id < (a->>'before')::bigint)
      order by e.id desc
      limit least(greatest(coalesce((a->>'limit')::int, 100), 1), 1000)
    ) s;
    return r;

  elsif p_op = 'report' then
    d_from := coalesce((a->>'from')::timestamptz, now() - interval '14 days');
    d_to := coalesce((a->>'to')::timestamptz, now());
    return jsonb_build_object(
      'totals', (select jsonb_build_object(
          'spins', count(*) filter (where kind = 'spin'),
          'stake', coalesce(sum(stake) filter (where kind = 'spin'), 0),
          'win', coalesce(sum(win) filter (where kind = 'spin'), 0),
          'players', count(distinct username) filter (where kind = 'spin'),
          'credits', coalesce(sum(amount) filter (where kind = 'credit'), 0),
          'bonus', coalesce(sum(amount) filter (where kind in ('bonus', 'wheel', 'mission')), 0),
          'jackpots', coalesce(sum(amount) filter (where kind = 'jackpot'), 0),
          'registrations', count(*) filter (where kind = 'register'))
        from vgd.events where at >= d_from and at < d_to),
      'days', (select coalesce(jsonb_agg(x order by x->>'day'), '[]') from (
          select jsonb_build_object('day', to_char(date_trunc('day', at), 'YYYY-MM-DD'),
            'spins', count(*) filter (where kind = 'spin'),
            'stake', coalesce(sum(stake) filter (where kind = 'spin'), 0),
            'win', coalesce(sum(win) filter (where kind = 'spin'), 0),
            'players', count(distinct username) filter (where kind = 'spin'),
            'registrations', count(*) filter (where kind = 'register')) x
          from vgd.events where at >= d_from and at < d_to group by date_trunc('day', at)) s),
      'games', (select coalesce(jsonb_agg(x), '[]') from (
          select jsonb_build_object('game', game, 'spins', count(*), 'stake', sum(stake), 'win', sum(win), 'players', count(distinct username)) x
          from vgd.events where kind = 'spin' and at >= d_from and at < d_to and game is not null
          group by game order by count(*) desc limit 50) s),
      'top_players', (select coalesce(jsonb_agg(x), '[]') from (
          select jsonb_build_object('username', username, 'spins', count(*), 'stake', sum(stake), 'win', sum(win)) x
          from vgd.events where kind = 'spin' and at >= d_from and at < d_to
          group by username order by sum(stake) desc limit 20) s),
      'player_count', (select count(*) from vgd.docs where col = 'player')
    );

  elsif p_op = 'audit_add' then
    insert into vgd.audit (admin, role, action, target, detail)
      values (a->>'admin', a->>'role', a->>'action', a->>'target', coalesce(a->'detail', '{}'));
    return 'true'::jsonb;

  elsif p_op = 'audit' then
    select coalesce(jsonb_agg(x), '[]') into r from (
      select jsonb_build_object('id', t.id, 'at', t.at, 'admin', t.admin, 'role', t.role, 'action', t.action, 'target', t.target, 'detail', t.detail) x
      from vgd.audit t
      where (a->>'admin' is null or t.admin = a->>'admin') and (a->>'target' is null or t.target = a->>'target')
        and (a->>'before' is null or t.id < (a->>'before')::bigint)
      order by t.id desc limit least(greatest(coalesce((a->>'limit')::int, 100), 1), 500)
    ) s;
    return r;
  end if;

  raise exception 'unknown op %', p_op;
end $$;

revoke all on function public.vgd_call(text, text, jsonb) from public, authenticated;
grant execute on function public.vgd_call(text, text, jsonb) to anon;
