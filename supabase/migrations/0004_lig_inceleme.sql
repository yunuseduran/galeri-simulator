-- İnceleme düzeltmeleri (kümeler, kapışma, özel lig):
-- * aynı oyuncudan eşzamanlı "Rakip Bul" istekleri sınırları atlayamaz (satır kilidi + tekil indeks)
-- * kapışma skoru küme tavanıyla sınırlı; gerçek zamana göre çok hızlı gün atlatma işaretlenir
-- * yeni oyun: önce bitmiş kapışmalar sonuçlanır; geçen haftanın sonucu korunur
-- * düşme hattı haftada bir dondurulur (moderatör çıkardıkça hat kaymaz)
-- * kapışmada gerçekte uygulanan puan değişimi yazılır; sonuçlandırma sıralı (kilitlenme yok)

create unique index duels_one_open_ranked on public.duels (a) where ranked and status = 'active';
create unique index duels_one_open_pair on public.duels (least(a, b), greatest(a, b))
  where ranked and status = 'active' and b is not null;

alter table public.ratings
  add column carry_week_id date,
  add column carry_week_profit numeric not null default 0;

create table public.league_relegation (
  league_id uuid not null references public.private_leagues (id) on delete cascade,
  week_id date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (league_id, week_id, user_id)
);
alter table public.league_relegation enable row level security;
revoke all on public.league_relegation from anon, authenticated;

drop function public.settle_duel(uuid, uuid);

create function public.settle_duel(p_id uuid, p_forfeit uuid default null) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d duels%rowtype;
  a_score numeric;
  b_score numeric;
  a_flag boolean;
  b_flag boolean := false;
  win uuid;
  lose uuid;
  bot_lost boolean := false;
  bot_won boolean := false;
  frac numeric;
  ceil_score numeric;
  win_old int;
  lose_old int;
  win_new int;
  lose_new int;
begin
  select * into d from duels where id = p_id and status = 'active' for update;
  if not found then return false; end if;

  a_score := d.a_last - d.a_start;
  if d.b is null then
    frac := least(1, greatest(0, extract(epoch from (least(now(), d.ends_at) - d.starts_at)) / extract(epoch from (d.ends_at - d.starts_at))));
    b_score := coalesce(d.bot_target, 0) * frac;
  else
    b_score := d.b_last - d.b_start;
    select coalesce(flagged, false) into b_flag from saves where user_id = d.b;
    b_flag := coalesce(b_flag, false);
  end if;
  -- skor tavanı: kümeye göre (yapay zekâ hedefinin 10 katı); şişirilmiş kâr kazandırmaz
  ceil_score := 3000000 * power(1.5::numeric, d.tier);
  a_score := least(a_score, ceil_score);
  b_score := least(b_score, ceil_score);
  select coalesce(flagged, false) into a_flag from saves where user_id = d.a;
  a_flag := coalesce(a_flag, false);

  if p_forfeit is not null then
    if p_forfeit = d.a then a_flag := true; else b_flag := true; end if;
  end if;

  if a_flag and b_flag then
    null; -- berabere
  elsif a_flag then
    if d.b is null then bot_won := true; else win := d.b; lose := d.a; end if;
  elsif b_flag then
    win := d.a; lose := d.b;
  elsif a_score > b_score then
    win := d.a; lose := d.b;
    bot_lost := d.b is null;
  elsif b_score > a_score then
    if d.b is null then bot_won := true; else win := d.b; lose := d.a; end if;
  end if;
  if bot_won then lose := d.a; end if;

  if d.ranked then
    if win is not null then
      insert into ratings (user_id) values (win) on conflict do nothing;
      select trophies into win_old from ratings where user_id = win for update;
      win_new := win_old + 30;
      update ratings set trophies = win_new, wins = wins + 1 where user_id = win;
      update league set trophies = win_new where user_id = win;
    end if;
    if lose is not null then
      insert into ratings (user_id) values (lose) on conflict do nothing;
      select trophies into lose_old from ratings where user_id = lose for update;
      lose_new := greatest(0, lose_old - 20);
      update ratings set trophies = lose_new, losses = losses + 1 where user_id = lose;
      update league set trophies = lose_new where user_id = lose;
    end if;
  end if;

  -- gerçekte uygulanan değişim yazılır (0'dayken −20 görünmesin)
  update duels set status = 'done', winner = win,
    a_delta = coalesce(case when win = d.a then win_new - win_old when lose = d.a then lose_new - lose_old end, 0),
    b_delta = coalesce(case when d.b is null then 0 when win = d.b then win_new - win_old when lose = d.b then lose_new - lose_old end, 0)
  where id = d.id;
  return true;
end;
$$;

create or replace function public.resolve_duels() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r record;
  n int := 0;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  for r in select id from duels where (a = uid or b = uid) and status = 'active' and ends_at <= now() order by id loop
    if settle_duel(r.id) then n := n + 1; end if;
  end loop;
  return n;
end;
$$;

create or replace function public.find_duel() returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  me saves%rowtype;
  rt ratings%rowtype;
  t int;
  opp uuid;
  opp_profit numeric := 0;
  bots text[] := array['Kurnaz Kemal', 'Hızlı Hülya', 'Pazarlıkçı Paşa', 'Sanayi Sedat', 'Galerici Gül', 'Komisyoncu Kaya'];
  new_id uuid;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  perform resolve_duels();
  select * into me from saves where user_id = uid;
  if not found then raise exception 'Önce oyuna başla.'; end if;
  if me.flagged then raise exception 'Kaydın denetimden geçemediği için kapışmaya giremezsin.'; end if;
  insert into ratings (user_id) values (uid) on conflict do nothing;
  -- aynı oyuncudan eşzamanlı istekler sırayla işlensin (sınırlar atlanamasın)
  select * into rt from ratings where user_id = uid for update;
  if rt.last_reset_at is not null and rt.last_reset_at > now() - interval '24 hours' then
    raise exception 'Yeni oyundan sonraki 24 saat puanlı kapışma açılamaz.';
  end if;
  if exists (select 1 from duels where a = uid and ranked and status = 'active') then
    raise exception 'Zaten açık bir kapışman var.';
  end if;
  if (select count(*) from duels where a = uid and ranked and (starts_at at time zone 'Europe/Istanbul')::date = tr_day()) >= 3 then
    raise exception 'Bugünkü 3 kapışma hakkın bitti.';
  end if;

  t := tier_of(rt.trophies);
  select s.user_id, s.profit into opp, opp_profit
  from saves s
  left join ratings r on r.user_id = s.user_id
  where s.user_id <> uid
    and not s.flagged
    and s.updated_at > now() - interval '48 hours'
    and tier_of(coalesce(r.trophies, 0)) = t
    and (select count(*) from duels x where x.b = s.user_id and x.ranked and x.status = 'active') < 2
    and not exists (select 1 from duels x where x.status = 'active'
                    and ((x.a = uid and x.b = s.user_id) or (x.a = s.user_id and x.b = uid)))
  order by random()
  limit 1;

  if opp is not null then
    -- rakibi kilitle ve sınırını yeniden denetle (eşzamanlı seçimler için)
    insert into ratings (user_id) values (opp) on conflict do nothing;
    perform 1 from ratings where user_id = opp for update;
    if (select count(*) from duels x where x.b = opp and x.ranked and x.status = 'active') >= 2 then
      opp := null;
    end if;
  end if;

  if opp is null then
    insert into duels (a, bot_name, bot_target, ranked, tier, a_start, a_last)
    values (uid, bots[1 + floor(random() * array_length(bots, 1))::int],
            round(300000 * power(1.5::numeric, t) * (0.7 + random() * 0.6)), true, t, me.profit, me.profit)
    returning id into new_id;
  else
    insert into duels (a, b, ranked, tier, a_start, a_last, b_start, b_last)
    values (uid, opp, true, t, me.profit, me.profit, opp_profit, opp_profit)
    returning id into new_id;
  end if;
  return new_id;
end;
$$;

create or replace function public.reset_save() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r record;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  -- bitmiş kapışmalar önce normal sonuçlanır (kazanılmış kapışma kaybettirilmez)
  perform resolve_duels();
  for r in select id from duels where (a = uid or b = uid) and status = 'active' order by id loop
    perform settle_duel(r.id, uid);
  end loop;
  insert into ratings (user_id, last_reset_at) values (uid, now())
  on conflict (user_id) do update set last_reset_at = now();
  -- geçen haftanın sonucu yeni oyuna taşınır
  update ratings r set
    carry_week_id = case when s.week_id = tr_week() then s.last_week_id
                         when s.week_id = tr_week() - 7 then s.week_id end,
    carry_week_profit = case when s.week_id = tr_week() then s.last_week_profit
                             when s.week_id = tr_week() - 7 then s.profit - s.week_start_profit else 0 end
  from saves s where s.user_id = uid and r.user_id = uid;
  delete from saves where user_id = uid;
  delete from league where user_id = uid;
end;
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
    if wk < cur_week then
      lwi := wk;
      lwp := s.profit - ws;
      ws := s.profit;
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
    select carry_week_id, carry_week_profit into lwi, lwp from ratings where user_id = uid;
    lwp := coalesce(lwp, 0);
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
                          week_id, week_start_profit, last_week_id, last_week_profit, updated_at)
  values (uid, p_data, p_rev, new_day, w, prof, b_day, b_wealth, b_profit, was_flagged, reason, wk, ws, lwi, lwp, now())
  on conflict (user_id) do update set
    data = excluded.data, rev = excluded.rev, day = excluded.day, wealth = excluded.wealth, profit = excluded.profit,
    base_day = excluded.base_day, base_wealth = excluded.base_wealth, base_profit = excluded.base_profit,
    flagged = excluded.flagged, flag_reason = excluded.flag_reason,
    week_id = excluded.week_id, week_start_profit = excluded.week_start_profit,
    last_week_id = excluded.last_week_id, last_week_profit = excluded.last_week_profit, updated_at = now();

  -- süren kapışmalarda son kâr (bitişten sonra gelen kayıt sayılmaz)
  update duels set a_last = prof where a = uid and status = 'active' and now() < ends_at and a_last is distinct from prof;
  update duels set b_last = prof where b = uid and status = 'active' and now() < ends_at and b_last is distinct from prof;

  insert into ratings (user_id) values (uid) on conflict do nothing;
  select trophies into troph from ratings where user_id = uid;
  select username into pname from profiles where id = uid;
  insert into league as l (user_id, username, gallery_name, home_city, total_profit, cars_sold, reputation, level, day, flagged,
                           trophies, week_id, week_profit, last_week_id, last_week_profit, updated_at)
  values (uid, coalesce(pname, 'Oyuncu'), left(p_data ->> 'galleryName', 40), city, prof, sold, rep, lvl, new_day, was_flagged,
          troph, wk, prof - ws, lwi, lwp, now())
  on conflict (user_id) do update set
    username = excluded.username, gallery_name = excluded.gallery_name, home_city = excluded.home_city,
    total_profit = excluded.total_profit, cars_sold = excluded.cars_sold, reputation = excluded.reputation,
    level = excluded.level, day = excluded.day, flagged = excluded.flagged, trophies = excluded.trophies,
    week_id = excluded.week_id, week_profit = excluded.week_profit,
    last_week_id = excluded.last_week_id, last_week_profit = excluded.last_week_profit, updated_at = now()
  where (l.username, l.gallery_name, l.home_city, l.total_profit, l.cars_sold, l.reputation, l.level, l.flagged,
         l.trophies, l.week_id, l.week_profit, l.last_week_id, l.last_week_profit)
        is distinct from
        (excluded.username, excluded.gallery_name, excluded.home_city, excluded.total_profit, excluded.cars_sold,
         excluded.reputation, excluded.level, excluded.flagged, excluded.trophies, excluded.week_id,
         excluded.week_profit, excluded.last_week_id, excluded.last_week_profit);

  return jsonb_build_object('status', 'ok', 'rev', p_rev, 'flagged', was_flagged, 'flag_reason', reason);
end;
$$;

/** Bu haftanın düşme hattı: haftada bir hesaplanıp dondurulur (çıkarılan/ayrılanın yerine kimse girmez) */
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
      order by coalesce(s.flagged, false) desc, coalesce(public.last_week_of(lg), 0) asc, m.joined_at desc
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

create or replace function public.kick_member(p_id uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from private_leagues where id = p_id and owner = auth.uid() and not closed) then
    raise exception 'Yalnızca moderatör çıkarabilir.';
  end if;
  if p_user not in (select relegation_set(p_id)) then
    raise exception 'Yalnızca geçen haftanın düşme hattındaki üyeler çıkarılabilir.';
  end if;
  delete from league_members where league_id = p_id and user_id = p_user;
  delete from league_relegation where league_id = p_id and user_id = p_user and week_id = tr_week();
  insert into league_bans (league_id, user_id, until) values (p_id, p_user, now() + interval '7 days')
  on conflict (league_id, user_id) do update set until = excluded.until;
end;
$$;

create or replace function public.league_standings(p_id uuid)
returns table (user_id uuid, username text, gallery_name text, week_profit numeric, last_week_profit numeric,
               trophies int, flagged boolean, joined_at timestamptz, relegation boolean, is_owner boolean)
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
           m.user_id = owner_id
    from league_members m
    join profiles p on p.id = m.user_id
    left join league lg on lg.user_id = m.user_id
    left join saves s on s.user_id = m.user_id
    left join ratings r on r.user_id = m.user_id
    where m.league_id = p_id
    order by coalesce(s.flagged, false), case when lg.week_id = tr_week() then lg.week_profit else 0 end desc;
end;
$$;

revoke execute on function public.settle_duel(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.relegation_set(uuid) from public, anon, authenticated;
