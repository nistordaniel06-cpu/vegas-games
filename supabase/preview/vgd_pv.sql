-- PREVIEW ONLY (test data): schema vgd_pv, function public.vgd_pv_call. Its secret hash is set separately.
-- Vegas Games data function, schema-neutral template. tools/gen-sql.mjs writes it out for
--   production: schema vgd,    function public.vgd_call
--   preview:    schema vgd_pv, function public.vgd_pv_call (test data only, its own secret)
-- New in this version (cashier): list filter "eq" (jsonb containment) and username search, report
-- totals for deposits, table payrefs (one payment record can settle one request only) and the op
-- dep_decide, which approves / asks / rejects a deposit request in ONE transaction: request row
-- locked (for update), state checked, payment record reserved, player Cash credited in cents,
-- event and audit rows written. Two operators approving at once: the second waits on the lock,
-- then sees the new state and fails with vg:state:approved; nothing is credited twice.
create schema if not exists vgd_pv;
revoke all on schema vgd_pv from public, anon, authenticated;

create table if not exists vgd_pv.config (name text primary key, value text not null);

-- JSON documents by collection: players, admins, sessions, settings.
create table if not exists vgd_pv.docs (
  col text not null,
  id text not null,
  data jsonb not null,
  version bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists docs_col_updated on vgd_pv.docs (col, updated_at desc);

-- Play and money events, for history and reports.
create table if not exists vgd_pv.events (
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
create index if not exists events_user_at on vgd_pv.events (username, at desc);
create index if not exists events_at on vgd_pv.events (at desc);
create index if not exists events_kind_at on vgd_pv.events (kind, at desc);

-- What admins did.
create table if not exists vgd_pv.audit (
  id bigserial primary key,
  at timestamptz not null default now(),
  admin text not null,
  role text not null,
  action text not null,
  target text,
  detail jsonb not null default '{}'
);
create index if not exists audit_at on vgd_pv.audit (at desc);

-- Payment records already used to settle a deposit request (bank reference, Revolut id...).
create table if not exists vgd_pv.payrefs (
  ref text primary key,
  dep_id text not null unique,
  at timestamptz not null default now(),
  admin text not null
);

alter table vgd_pv.config enable row level security;
alter table vgd_pv.docs enable row level security;
alter table vgd_pv.events enable row level security;
alter table vgd_pv.audit enable row level security;
alter table vgd_pv.payrefs enable row level security;
revoke all on all tables in schema vgd_pv from public, anon, authenticated;
revoke all on all sequences in schema vgd_pv from public, anon, authenticated;

create or replace function public.vgd_pv_call(p_secret text, p_op text, p_args jsonb default '{}')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a jsonb := coalesce(p_args, '{}');
  v bigint; r jsonb; total bigint;
  d_from timestamptz; d_to timestamptz;
  dep jsonb; pl jsonb; st text; act text; nxt text; v_ref text := ''; other text; cents bigint; hist jsonb;
  elig bigint; cash_n numeric; real_n numeric; res_n numeric; pm jsonb;
begin
  if p_secret is null or not exists (
    select 1 from vgd_pv.config where name = 'secret_sha256' and value = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_op = 'get' then
    select jsonb_build_object('data', d.data, 'version', d.version) into r
      from vgd_pv.docs d where d.col = a->>'col' and d.id = a->>'id';
    return r;

  elsif p_op = 'put' then
    if a ? 'if_version' and a->'if_version' <> 'null'::jsonb then
      update vgd_pv.docs set data = a->'data', version = version + 1, updated_at = now()
        where col = a->>'col' and id = a->>'id' and version = (a->>'if_version')::bigint returning version into v;
      if v is null then raise exception 'precondition failed' using errcode = 'P0001'; end if;
    elsif coalesce((a->>'create')::boolean, false) then
      insert into vgd_pv.docs (col, id, data) values (a->>'col', a->>'id', a->'data')
        on conflict (col, id) do nothing returning version into v;
      if v is null then raise exception 'already exists' using errcode = 'P0001'; end if;
    else
      insert into vgd_pv.docs (col, id, data) values (a->>'col', a->>'id', a->'data')
        on conflict (col, id) do update set data = excluded.data, version = vgd_pv.docs.version + 1, updated_at = now()
        returning version into v;
    end if;
    return to_jsonb(v);

  elsif p_op = 'put_many' then
    -- a: docs [{col, id, data, if_version | create}]. All writes or none (one transaction): used by the
    -- table games to move chips between a player's wallet and a poker table in one step.
    r := '[]';
    for pm in select value from jsonb_array_elements(a->'docs') loop
      v := null;
      if pm ? 'if_version' and pm->'if_version' <> 'null'::jsonb then
        update vgd_pv.docs set data = pm->'data', version = version + 1, updated_at = now()
          where col = pm->>'col' and id = pm->>'id' and version = (pm->>'if_version')::bigint returning version into v;
        if v is null then raise exception 'precondition failed' using errcode = 'P0001'; end if;
      else
        insert into vgd_pv.docs (col, id, data) values (pm->>'col', pm->>'id', pm->'data')
          on conflict (col, id) do nothing returning version into v;
        if v is null then raise exception 'already exists' using errcode = 'P0001'; end if;
      end if;
      r := r || to_jsonb(v);
    end loop;
    return r;

  elsif p_op = 'del' then
    delete from vgd_pv.docs where col = a->>'col' and id = a->>'id';
    return 'true'::jsonb;

  elsif p_op = 'list' then
    -- a: col, q (search in id / email / display), sort (updated|created|id|balance|vip), limit, offset
    select count(*) into total from vgd_pv.docs d
      where d.col = a->>'col'
        and (coalesce(a->>'q', '') = '' or d.id ilike '%' || (a->>'q') || '%'
             or d.data->>'email' ilike '%' || (a->>'q') || '%' or d.data->>'display' ilike '%' || (a->>'q') || '%'
             or d.data->>'username' ilike '%' || (a->>'q') || '%')
        and (a->'eq' is null or d.data @> (a->'eq'));
    select coalesce(jsonb_agg(x), '[]') into r from (
      select jsonb_build_object('id', d.id, 'data', d.data, 'version', d.version, 'created_at', d.created_at, 'updated_at', d.updated_at) x
      from vgd_pv.docs d
      where d.col = a->>'col'
        and (coalesce(a->>'q', '') = '' or d.id ilike '%' || (a->>'q') || '%'
             or d.data->>'email' ilike '%' || (a->>'q') || '%' or d.data->>'display' ilike '%' || (a->>'q') || '%'
             or d.data->>'username' ilike '%' || (a->>'q') || '%')
        and (a->'eq' is null or d.data @> (a->'eq'))
      order by
        case when a->>'sort' = 'balance' then coalesce((d.data->>'cash')::numeric, 0) + coalesce((d.data->>'bonus')::numeric, 0) end desc nulls last,
        case when a->>'sort' = 'vip' then (d.data->>'vip')::numeric end desc nulls last,
        case when a->>'sort' = 'id' then d.id end asc,
        case when a->>'sort' = 'created' then d.created_at end desc,
        case when a->>'sort' = 'oldest' then d.created_at end asc,
        d.updated_at desc
      limit least(greatest(coalesce((a->>'limit')::int, 50), 1), 500) offset greatest(coalesce((a->>'offset')::int, 0), 0)
    ) s;
    return jsonb_build_object('total', total, 'rows', r);

  elsif p_op = 'expire_sessions' then
    delete from vgd_pv.docs where col = 'sess' and (data->>'exp')::bigint < (extract(epoch from now()) * 1000)::bigint;
    return 'true'::jsonb;

  elsif p_op = 'events_add' then
    insert into vgd_pv.events (kind, username, game, stake, win, amount, meta)
      select e->>'kind', e->>'username', e->>'game', coalesce((e->>'stake')::numeric, 0), coalesce((e->>'win')::numeric, 0),
             coalesce((e->>'amount')::numeric, 0), coalesce(e->'meta', '{}')
      from jsonb_array_elements(a->'rows') e;
    return 'true'::jsonb;

  elsif p_op = 'events' then
    select coalesce(jsonb_agg(x), '[]') into r from (
      select jsonb_build_object('id', e.id, 'at', e.at, 'kind', e.kind, 'username', e.username, 'game', e.game,
        'stake', e.stake, 'win', e.win, 'amount', e.amount, 'meta', e.meta) x
      from vgd_pv.events e
      where (a->>'username' is null or e.username = a->>'username')
        and (a->>'kind' is null or e.kind = a->>'kind')
        and (a->'kinds' is null or e.kind in (select jsonb_array_elements_text(a->'kinds')))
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
          'deposits', coalesce(sum(amount) filter (where kind = 'deposit'), 0),
          'withdrawals', coalesce(sum(amount) filter (where kind = 'withdrawal'), 0),
          'bonus', coalesce(sum(amount) filter (where kind in ('bonus', 'wheel', 'mission')), 0),
          'jackpots', coalesce(sum(amount) filter (where kind = 'jackpot'), 0),
          'registrations', count(*) filter (where kind = 'register'))
        from vgd_pv.events where at >= d_from and at < d_to),
      'days', (select coalesce(jsonb_agg(x order by x->>'day'), '[]') from (
          select jsonb_build_object('day', to_char(date_trunc('day', at), 'YYYY-MM-DD'),
            'spins', count(*) filter (where kind = 'spin'),
            'stake', coalesce(sum(stake) filter (where kind = 'spin'), 0),
            'win', coalesce(sum(win) filter (where kind = 'spin'), 0),
            'players', count(distinct username) filter (where kind = 'spin'),
            'registrations', count(*) filter (where kind = 'register')) x
          from vgd_pv.events where at >= d_from and at < d_to group by date_trunc('day', at)) s),
      'games', (select coalesce(jsonb_agg(x), '[]') from (
          select jsonb_build_object('game', game, 'spins', count(*), 'stake', sum(stake), 'win', sum(win), 'players', count(distinct username)) x
          from vgd_pv.events where kind = 'spin' and at >= d_from and at < d_to and game is not null
          group by game order by count(*) desc limit 50) s),
      'top_players', (select coalesce(jsonb_agg(x), '[]') from (
          select jsonb_build_object('username', username, 'spins', count(*), 'stake', sum(stake), 'win', sum(win)) x
          from vgd_pv.events where kind = 'spin' and at >= d_from and at < d_to
          group by username order by sum(stake) desc limit 20) s),
      'player_count', (select count(*) from vgd_pv.docs where col = 'player')
    );

  elsif p_op = 'audit_add' then
    insert into vgd_pv.audit (admin, role, action, target, detail)
      values (a->>'admin', a->>'role', a->>'action', a->>'target', coalesce(a->'detail', '{}'));
    return 'true'::jsonb;

  elsif p_op = 'audit' then
    select coalesce(jsonb_agg(x), '[]') into r from (
      select jsonb_build_object('id', t.id, 'at', t.at, 'admin', t.admin, 'role', t.role, 'action', t.action, 'target', t.target, 'detail', t.detail) x
      from vgd_pv.audit t
      where (a->>'admin' is null or t.admin = a->>'admin') and (a->>'target' is null or t.target = a->>'target')
        and (a->>'before' is null or t.id < (a->>'before')::bigint)
      order by t.id desc limit least(greatest(coalesce((a->>'limit')::int, 100), 1), 500)
    ) s;
    return r;

  elsif p_op = 'dep_decide' then
    -- a: id, action (approve | clarify | reject), admin, role, note, pay_ref, at (ms), player_note (jsonb)
    select d.data into dep from vgd_pv.docs d where d.col = 'dep' and d.id = a->>'id' for update;
    if dep is null then raise exception 'vg:not_found'; end if;
    st := dep->>'status'; act := a->>'action';
    if act = 'approve' then
      if st <> 'review' then raise exception 'vg:state:%', st; end if;
      v_ref := upper(btrim(coalesce(a->>'pay_ref', '')));
      if v_ref = '' then raise exception 'vg:pay_ref_required'; end if;
      begin
        insert into vgd_pv.payrefs (ref, dep_id, admin) values (v_ref, a->>'id', coalesce(a->>'admin', '?'));
      exception when unique_violation then
        select p.dep_id into other from vgd_pv.payrefs p where p.ref = v_ref;
        raise exception 'vg:pay_ref_used:%', coalesce(other, a->>'id');
      end;
      nxt := 'approved';
    elsif act = 'clarify' then
      if st <> 'review' then raise exception 'vg:state:%', st; end if;
      nxt := 'clarify';
    elsif act = 'reject' then
      if st not in ('awaiting', 'review', 'clarify') then raise exception 'vg:state:%', st; end if;
      nxt := 'rejected';
    else
      raise exception 'vg:bad_action';
    end if;
    cents := (dep->>'cents')::bigint;
    if cents is null or cents <= 0 then raise exception 'vg:bad_amount'; end if;
    select d.data into pl from vgd_pv.docs d where d.col = 'player' and d.id = dep->>'username' for update;
    if pl is null then raise exception 'vg:no_player'; end if;
    if nxt = 'approved' then
      -- the deposited amount is withdrawable Cash (0 <= real <= cash)
      cash_n := coalesce((pl->>'cash')::numeric, 0); real_n := greatest(least(coalesce((pl->>'real')::numeric, 0), cash_n), 0);
      pl := jsonb_set(pl, '{cash}', to_jsonb(round(cash_n + cents::numeric / 100, 2)));
      pl := jsonb_set(pl, '{real}', to_jsonb(round(real_n + cents::numeric / 100, 2)));
      pl := jsonb_set(pl, '{credits}', coalesce(pl->'credits', '[]') || jsonb_build_array(jsonb_build_object('at', (a->>'at')::bigint, 'amount', cents::numeric / 100, 'dep', a->>'id')));
    end if;
    if nxt in ('approved', 'rejected') and pl->>'depOpen' = a->>'id' then pl := jsonb_set(pl, '{depOpen}', 'null'); end if;
    if a ? 'player_note' then
      pl := jsonb_set(pl, '{notes}', (select coalesce(jsonb_agg(e order by o), '[]') from jsonb_array_elements(jsonb_build_array(a->'player_note') || coalesce(pl->'notes', '[]')) with ordinality t(e, o) where o <= 60));
    end if;
    update vgd_pv.docs set data = pl, version = version + 1, updated_at = now() where col = 'player' and id = dep->>'username';
    hist := jsonb_build_object('at', (a->>'at')::bigint, 'by', a->>'admin', 'role', a->>'role', 'from', st, 'to', nxt, 'note', coalesce(a->>'note', ''), 'payRef', nullif(v_ref, ''));
    dep := jsonb_set(dep, '{status}', to_jsonb(nxt));
    dep := jsonb_set(dep, '{history}', coalesce(dep->'history', '[]') || jsonb_build_array(hist));
    dep := jsonb_set(dep, '{updated}', a->'at');
    if nxt = 'approved' then dep := dep || jsonb_build_object('payRef', v_ref, 'decidedBy', a->>'admin', 'decidedAt', (a->>'at')::bigint, 'creditedCents', cents); end if;
    if nxt = 'rejected' then dep := dep || jsonb_build_object('reason', a->>'note', 'decidedBy', a->>'admin', 'decidedAt', (a->>'at')::bigint); end if;
    if nxt = 'clarify' then dep := dep || jsonb_build_object('question', a->>'note'); end if;
    update vgd_pv.docs set data = dep, version = version + 1, updated_at = now() where col = 'dep' and id = a->>'id';
    if nxt = 'approved' then
      insert into vgd_pv.events (kind, username, amount, meta)
        values ('deposit', dep->>'username', cents::numeric / 100, jsonb_build_object('dep', a->>'id', 'payRef', v_ref, 'admin', a->>'admin', 'cents', cents));
    end if;
    insert into vgd_pv.audit (admin, role, action, target, detail)
      values (a->>'admin', a->>'role', 'deposit_' || act, a->>'id', jsonb_build_object('player', dep->>'username', 'from', st, 'to', nxt, 'cents', cents, 'note', coalesce(a->>'note', ''), 'payRef', nullif(v_ref, '')));
    return jsonb_build_object('dep', dep, 'cash', pl->'cash');

  elsif p_op = 'wd_create' then
    -- a: id, username, cents, at, doc (the request as saved). In ONE transaction: player row locked,
    -- withdrawable Cash checked, amount moved from Cash (and its eligible part) to reserved, request saved.
    -- A retry with the same id returns the request already made and reserves nothing more.
    select d.data into pl from vgd_pv.docs d where d.col = 'player' and d.id = a->>'username' for update;
    if pl is null then raise exception 'vg:no_player'; end if;
    select d.data into dep from vgd_pv.docs d where d.col = 'wd' and d.id = a->>'id';
    if dep is not null then
      if dep->>'username' <> a->>'username' then raise exception 'vg:not_found'; end if;
      return jsonb_build_object('wd', dep, 'again', true, 'player', pl);
    end if;
    if pl->>'status' = 'blocked' then raise exception 'vg:blocked'; end if;
    cents := (a->>'cents')::bigint;
    if cents is null or cents <= 0 then raise exception 'vg:bad_amount'; end if;
    cash_n := coalesce((pl->>'cash')::numeric, 0); real_n := greatest(least(coalesce((pl->>'real')::numeric, 0), cash_n), 0); res_n := coalesce((pl->>'reserved')::numeric, 0);
    elig := floor(real_n * 100);
    if cents > elig then raise exception 'vg:insufficient:%', elig; end if;
    pl := jsonb_set(pl, '{cash}', to_jsonb(round(cash_n - cents::numeric / 100, 2)));
    pl := jsonb_set(pl, '{real}', to_jsonb(round(real_n - cents::numeric / 100, 2)));
    pl := jsonb_set(pl, '{reserved}', to_jsonb(round(res_n + cents::numeric / 100, 2)));
    update vgd_pv.docs set data = pl, version = version + 1, updated_at = now() where col = 'player' and id = a->>'username';
    insert into vgd_pv.docs (col, id, data) values ('wd', a->>'id', a->'doc');
    return jsonb_build_object('wd', a->'doc', 'player', pl);

  elsif p_op = 'wd_decide' then
    -- a: id, action (approve | reject | paid), admin, role, note, pay_ref, at, player_note.
    -- reject releases the reserve back to Cash once; paid clears the reserve once (Cash is not touched again).
    select d.data into dep from vgd_pv.docs d where d.col = 'wd' and d.id = a->>'id' for update;
    if dep is null then raise exception 'vg:not_found'; end if;
    st := dep->>'status'; act := a->>'action';
    if act = 'approve' then
      if st <> 'pending' then raise exception 'vg:state:%', st; end if;
      nxt := 'approved';
    elsif act = 'reject' then
      if st not in ('pending', 'approved') then raise exception 'vg:state:%', st; end if;
      nxt := 'rejected';
    elsif act = 'paid' then
      if st <> 'approved' then raise exception 'vg:state:%', st; end if;
      v_ref := upper(btrim(coalesce(a->>'pay_ref', '')));
      if v_ref = '' then raise exception 'vg:pay_ref_required'; end if;
      begin
        insert into vgd_pv.payrefs (ref, dep_id, admin) values ('OUT:' || v_ref, 'W:' || (a->>'id'), coalesce(a->>'admin', '?'));
      exception when unique_violation then
        select substr(p.dep_id, 3) into other from vgd_pv.payrefs p where p.ref = 'OUT:' || v_ref;
        raise exception 'vg:pay_ref_used:%', coalesce(other, a->>'id');
      end;
      nxt := 'paid';
    else
      raise exception 'vg:bad_action';
    end if;
    cents := (dep->>'cents')::bigint;
    select d.data into pl from vgd_pv.docs d where d.col = 'player' and d.id = dep->>'username' for update;
    if pl is null then raise exception 'vg:no_player'; end if;
    res_n := coalesce((pl->>'reserved')::numeric, 0);
    if nxt in ('rejected', 'paid') then
      if res_n + 0.000001 < cents::numeric / 100 then raise exception 'vg:reserve_mismatch'; end if;
      pl := jsonb_set(pl, '{reserved}', to_jsonb(round(res_n - cents::numeric / 100, 2)));
    end if;
    if nxt = 'rejected' then
      cash_n := coalesce((pl->>'cash')::numeric, 0);
      real_n := greatest(least(coalesce((pl->>'real')::numeric, 0), cash_n), 0);
      pl := jsonb_set(pl, '{cash}', to_jsonb(round(cash_n + cents::numeric / 100, 2)));
      pl := jsonb_set(pl, '{real}', to_jsonb(round(real_n + cents::numeric / 100, 2)));
    end if;
    if a ? 'player_note' then
      pl := jsonb_set(pl, '{notes}', (select coalesce(jsonb_agg(e order by o), '[]') from jsonb_array_elements(jsonb_build_array(a->'player_note') || coalesce(pl->'notes', '[]')) with ordinality t(e, o) where o <= 60));
    end if;
    update vgd_pv.docs set data = pl, version = version + 1, updated_at = now() where col = 'player' and id = dep->>'username';
    hist := jsonb_build_object('at', (a->>'at')::bigint, 'by', a->>'admin', 'role', a->>'role', 'from', st, 'to', nxt, 'note', coalesce(a->>'note', ''), 'payRef', nullif(v_ref, ''));
    dep := jsonb_set(dep, '{status}', to_jsonb(nxt));
    dep := jsonb_set(dep, '{history}', coalesce(dep->'history', '[]') || jsonb_build_array(hist));
    dep := jsonb_set(dep, '{updated}', a->'at');
    if nxt = 'approved' then dep := dep || jsonb_build_object('approvedBy', a->>'admin', 'approvedAt', (a->>'at')::bigint); end if;
    if nxt = 'rejected' then dep := dep || jsonb_build_object('reason', a->>'note', 'decidedBy', a->>'admin', 'decidedAt', (a->>'at')::bigint); end if;
    if nxt = 'paid' then dep := dep || jsonb_build_object('payRef', v_ref, 'paidBy', a->>'admin', 'paidAt', (a->>'at')::bigint); end if;
    update vgd_pv.docs set data = dep, version = version + 1, updated_at = now() where col = 'wd' and id = a->>'id';
    if nxt = 'paid' then
      insert into vgd_pv.events (kind, username, amount, meta)
        values ('withdrawal', dep->>'username', cents::numeric / 100, jsonb_build_object('wd', a->>'id', 'payRef', v_ref, 'admin', a->>'admin', 'cents', cents, 'net', dep->'netCents', 'fee', dep->'feeCents'));
    end if;
    insert into vgd_pv.audit (admin, role, action, target, detail)
      values (a->>'admin', a->>'role', 'withdrawal_' || act, a->>'id', jsonb_build_object('player', dep->>'username', 'from', st, 'to', nxt, 'cents', cents, 'note', coalesce(a->>'note', ''), 'payRef', nullif(v_ref, '')));
    return jsonb_build_object('wd', dep, 'player', pl);
  end if;

  raise exception 'unknown op %', p_op;
end $$;

revoke all on function public.vgd_pv_call(text, text, jsonb) from public, authenticated;
grant execute on function public.vgd_pv_call(text, text, jsonb) to anon;
