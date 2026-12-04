-- Özel lig haftalık rozete göre sıralanır. Rozet = kayıttaki başarım kademelerinin toplamı (sunucu hesaplar).
-- Yalnız sütun ekler; league_standings yeni sütunları sona koyar (eski istemci bozulmaz).

alter table public.saves
  add column if not exists badges int not null default 0,
  add column if not exists week_start_badges int not null default 0,
  add column if not exists last_week_badges int not null default 0;
alter table public.league
  add column if not exists badges int not null default 0,
  add column if not exists week_badges int not null default 0,
  add column if not exists last_week_badges int not null default 0;
alter table public.ratings
  add column if not exists carry_week_badges int not null default 0;

-- Rozet sayısı: achievements nesnesindeki pozitif tam sayıların toplamı, 0-500
create or replace function public.badges_of(p_data jsonb) returns int
language sql immutable as $$
  select least(500, coalesce((
    select sum(case when e.value ~ '^[0-9]{1,4}$' then e.value::int else 0 end)
    from jsonb_each_text(case when jsonb_typeof(p_data -> 'achievements') = 'object' then p_data -> 'achievements' else '{}'::jsonb end) e
  ), 0))::int
$$;

create or replace function public.last_week_badges_of(l league) returns int
language sql stable as $$
  select case
    when l.last_week_id = tr_week() - 7 then l.last_week_badges
    when l.week_id = tr_week() - 7 then l.week_badges
    else 0 end
$$;

create or replace function public.submit_save(p_data jsonb, p_rev bigint) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  s saves%rowtype;
  new_day int;
  w numeric;
  prof numeric;
  b_day int;
  b_wealth numeric := 2500000;
  b_profit numeric := 0;
  was_flagged boolean := false;
  reason text;
  d int;
  cap numeric;
  pname text;
  city int;
  lvl int;
  rep int;
  sold int;
  cur_week date := tr_week();
  wk date;
  ws numeric := 0;
  lwi date;
  lwp numeric := 0;
  troph int;
  bg int;
  wsb int := 0;
  lwb int := 0;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  if jsonb_typeof(p_data) <> 'object' then raise exception 'geçersiz kayıt'; end if;
  if octet_length(p_data::text) > 1500000 then raise exception 'kayıt çok büyük'; end if;

  new_day := (p_data ->> 'day')::int;
  city := (p_data ->> 'homeCity')::int;
  lvl := coalesce((p_data ->> 'level')::int, 1);
  rep := coalesce((p_data ->> 'reputation')::int, 0);
  sold := coalesce((p_data -> 'stats' ->> 'carsSold')::int, 0);
  prof := coalesce((p_data -> 'stats' ->> 'totalProfit')::numeric, 0);
  if new_day is null or new_day < 1 or new_day > 100000
     or city is null or city < 1 or city > 81
     or lvl < 1 or lvl > 1000 or rep < 0 or rep > 100 or sold < 0 or sold > 10000000 then
    raise exception 'geçersiz kayıt';
  end if;
  w := wealth_of(p_data);
  bg := badges_of(p_data);
  wsb := bg;
  b_day := 0;
  wk := cur_week;

  select * into s from saves where user_id = uid for update;
  if found then
    if p_rev <= s.rev then
      return jsonb_build_object('status', 'stale', 'rev', s.rev, 'data', s.data,
                                'flagged', s.flagged, 'flag_reason', s.flag_reason);
    end if;
    was_flagged := s.flagged;
    reason := s.flag_reason;
    b_day := s.base_day;
    b_wealth := s.base_wealth;
    b_profit := s.base_profit;
    if new_day > s.day then
      b_day := s.day;
      b_wealth := s.wealth;
      b_profit := s.profit;
    elsif new_day < s.day and not was_flagged then
      was_flagged := true;
      reason := 'Gün geriye gitti';
    end if;
    -- hafta devri
    wk := coalesce(s.week_id, cur_week);
    ws := case when s.week_id is null then s.profit else s.week_start_profit end;
    lwi := s.last_week_id;
    lwp := s.last_week_profit;
    wsb := case when s.week_id is null then s.badges else s.week_start_badges end;
    lwb := s.last_week_badges;
    if wk < cur_week then
      lwi := wk;
      lwp := s.profit - ws;
      ws := s.profit;
      lwb := s.badges - wsb;
      wsb := s.badges;
      wk := cur_week;
    end if;
    -- gerçek zamana göre çok hızlı gün atlatma (5 sn'de 1 günden hızlı, 3 gün pay)
    if not was_flagged and new_day - s.day > 3 + floor(extract(epoch from (now() - s.updated_at)) / 5) then
      was_flagged := true;
      reason := 'Günler olağan dışı hızlı ilerledi';
    end if;
  else
    if new_day > 2 then
      was_flagged := true;
      reason := 'Kayıt yeni oyunla başlamıyor';
    end if;
    -- yeni oyun: geçen haftanın sonucu korunur (düşme hattı adil kalsın)
    select carry_week_id, carry_week_profit, carry_week_badges into lwi, lwp, lwb from ratings where user_id = uid;
    lwp := coalesce(lwp, 0);
    lwb := coalesce(lwb, 0);
  end if;

  d := least(60, greatest(1, new_day - b_day));
  cap := greatest(b_wealth, 0) * power(1.5::numeric, d) + 4000000 * d;
  if not was_flagged and w > cap then
    was_flagged := true;
    reason := 'Servet olağan dışı hızla arttı';
  end if;
  if not was_flagged and prof - b_profit > cap - greatest(b_wealth, 0) then
    was_flagged := true;
    reason := 'Kâr olağan dışı hızla arttı';
  end if;

  insert into saves as t (user_id, data, rev, day, wealth, profit, base_day, base_wealth, base_profit, flagged, flag_reason,
                          week_id, week_start_profit, last_week_id, last_week_profit,
                          badges, week_start_badges, last_week_badges, updated_at)
  values (uid, p_data, p_rev, new_day, w, prof, b_day, b_wealth, b_profit, was_flagged, reason, wk, ws, lwi, lwp,
          bg, wsb, lwb, now())
  on conflict (user_id) do update set
    data = excluded.data, rev = excluded.rev, day = excluded.day, wealth = excluded.wealth, profit = excluded.profit,
    base_day = excluded.base_day, base_wealth = excluded.base_wealth, base_profit = excluded.base_profit,
    flagged = excluded.flagged, flag_reason = excluded.flag_reason,
    week_id = excluded.week_id, week_start_profit = excluded.week_start_profit,
    last_week_id = excluded.last_week_id, last_week_profit = excluded.last_week_profit,
    badges = excluded.badges, week_start_badges = excluded.week_start_badges,
    last_week_badges = excluded.last_week_badges, updated_at = now();

  -- süren kapışmalarda son kâr (bitişten sonra gelen kayıt sayılmaz)
  update duels set a_last = prof where a = uid and status = 'active' and now() < ends_at and a_last is distinct from prof;
  update duels set b_last = prof where b = uid and status = 'active' and now() < ends_at and b_last is distinct from prof;

  insert into ratings (user_id) values (uid) on conflict do nothing;
  select trophies into troph from ratings where user_id = uid;
  select username into pname from profiles where id = uid;
  insert into league as l (user_id, username, gallery_name, home_city, total_profit, cars_sold, reputation, level, day, flagged,
                           trophies, week_id, week_profit, last_week_id, last_week_profit,
                           badges, week_badges, last_week_badges, updated_at)
  values (uid, coalesce(pname, 'Oyuncu'), left(p_data ->> 'galleryName', 40), city, prof, sold, rep, lvl, new_day, was_flagged,
          troph, wk, prof - ws, lwi, lwp, bg, greatest(0, bg - wsb), lwb, now())
  on conflict (user_id) do update set
    username = excluded.username, gallery_name = excluded.gallery_name, home_city = excluded.home_city,
    total_profit = excluded.total_profit, cars_sold = excluded.cars_sold, reputation = excluded.reputation,
    level = excluded.level, day = excluded.day, flagged = excluded.flagged, trophies = excluded.trophies,
    week_id = excluded.week_id, week_profit = excluded.week_profit,
    last_week_id = excluded.last_week_id, last_week_profit = excluded.last_week_profit,
    badges = excluded.badges, week_badges = excluded.week_badges, last_week_badges = excluded.last_week_badges,
    updated_at = now()
  where (l.username, l.gallery_name, l.home_city, l.total_profit, l.cars_sold, l.reputation, l.level, l.flagged,
         l.trophies, l.week_id, l.week_profit, l.last_week_id, l.last_week_profit,
         l.badges, l.week_badges, l.last_week_badges)
        is distinct from
        (excluded.username, excluded.gallery_name, excluded.home_city, excluded.total_profit, excluded.cars_sold,
         excluded.reputation, excluded.level, excluded.flagged, excluded.trophies, excluded.week_id,
         excluded.week_profit, excluded.last_week_id, excluded.last_week_profit,
         excluded.badges, excluded.week_badges, excluded.last_week_badges);

  return jsonb_build_object('status', 'ok', 'rev', p_rev, 'flagged', was_flagged, 'flag_reason', reason);
end;
$$;

create or replace function public.reset_save() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  d record;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  -- bitmiş kapışmalar önce normal sonuçlanır (kazanılmış kapışma kaybettirilmez)
  perform resolve_duels();
  for d in select id from duels where (a = uid or b = uid) and status = 'active' order by id loop
    perform settle_duel(d.id, uid);
  end loop;
  insert into ratings (user_id, last_reset_at) values (uid, now())
  on conflict (user_id) do update set last_reset_at = now();
  -- geçen haftanın sonucu yeni oyuna taşınır
  update ratings as rt set
    carry_week_id = case when s.week_id = tr_week() then s.last_week_id
                         when s.week_id = tr_week() - 7 then s.week_id end,
    carry_week_profit = case when s.week_id = tr_week() then s.last_week_profit
                             when s.week_id = tr_week() - 7 then s.profit - s.week_start_profit else 0 end,
    carry_week_badges = case when s.week_id = tr_week() then s.last_week_badges
                             when s.week_id = tr_week() - 7 then s.badges - s.week_start_badges else 0 end
  from saves s where s.user_id = uid and rt.user_id = uid;
  delete from saves where user_id = uid;
  delete from league where user_id = uid;
end;
$$;

create or replace function public.relegation_set(p_id uuid) returns setof uuid
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  since timestamptz := (tr_week() - 7)::timestamp at time zone 'Europe/Istanbul';
  owner_id uuid;
begin
  if not exists (select 1 from league_relegation where league_id = p_id and week_id = tr_week()) then
    perform pg_advisory_xact_lock(hashtext(p_id::text));
  end if;
  if not exists (select 1 from league_relegation where league_id = p_id and week_id = tr_week())
     and (select count(*) from league_members where league_id = p_id and joined_at < since) >= 6 then
    select owner into owner_id from private_leagues where id = p_id;
    insert into league_relegation (league_id, week_id, user_id)
    select p_id, tr_week(), x.user_id from (
      select m.user_id
      from league_members m
      left join league lg on lg.user_id = m.user_id
      left join saves s on s.user_id = m.user_id
      where m.league_id = p_id and m.joined_at < since
      order by coalesce(s.flagged, false) desc, coalesce(public.last_week_badges_of(lg), 0) asc,
               coalesce(public.last_week_of(lg), 0) asc, m.joined_at desc
      limit 3) x
    where x.user_id is distinct from owner_id
    on conflict do nothing;
  end if;
  return query
    select r.user_id from league_relegation r
    join league_members m on m.league_id = r.league_id and m.user_id = r.user_id
    where r.league_id = p_id and r.week_id = tr_week();
end;
$$;

drop function if exists public.league_standings(uuid);
create function public.league_standings(p_id uuid)
returns table (user_id uuid, username text, gallery_name text, week_profit numeric, last_week_profit numeric,
               trophies int, flagged boolean, joined_at timestamptz, relegation boolean, is_owner boolean,
               week_badges int, last_week_badges int, total_badges int)
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  owner_id uuid;
begin
  if not public.is_league_member(p_id) then raise exception 'Bu ligin üyesi değilsin.'; end if;
  select owner into owner_id from private_leagues where id = p_id;
  return query
    select m.user_id, p.username, lg.gallery_name,
           case when lg.week_id = tr_week() then lg.week_profit else 0 end,
           coalesce(public.last_week_of(lg), 0),
           coalesce(r.trophies, 0), coalesce(s.flagged, false), m.joined_at,
           m.user_id in (select relegation_set(p_id)),
           m.user_id = owner_id,
           case when lg.week_id = tr_week() then coalesce(lg.week_badges, 0) else 0 end,
           coalesce(public.last_week_badges_of(lg), 0),
           coalesce(lg.badges, 0)
    from league_members m
    join profiles p on p.id = m.user_id
    left join league lg on lg.user_id = m.user_id
    left join saves s on s.user_id = m.user_id
    left join ratings r on r.user_id = m.user_id
    where m.league_id = p_id
    order by coalesce(s.flagged, false),
             case when lg.week_id = tr_week() then coalesce(lg.week_badges, 0) else 0 end desc,
             case when lg.week_id = tr_week() then lg.week_profit else 0 end desc;
end;
$$;

revoke execute on function public.relegation_set(uuid) from public, anon, authenticated;
revoke execute on function public.league_standings(uuid) from public, anon;
grant execute on function public.league_standings(uuid) to authenticated;
