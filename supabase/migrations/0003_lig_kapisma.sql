-- Kupa puanı ve kümeler, haftalık kâr, bireysel kapışma, özel ligler.
-- Zamanlanmış görev yok: hafta devri ve kapışma ilerlemesi submit_save içinde,
-- kapışma sonuçları resolve_duels() çağrılınca işlenir.

-- ---------- yardımcılar ----------

create function public.tier_of(p int) returns int
language sql immutable as $$ select least(9, greatest(0, coalesce(p, 0)) / 300) $$;

create function public.tr_week() returns date
language sql stable as $$ select date_trunc('week', now() at time zone 'Europe/Istanbul')::date $$;

create function public.tr_day() returns date
language sql stable as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

-- ---------- tablolar ----------

create table public.ratings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  trophies int not null default 0 check (trophies >= 0),
  wins int not null default 0,
  losses int not null default 0,
  last_reset_at timestamptz
);

alter table public.saves
  add column week_id date,
  add column week_start_profit numeric not null default 0,
  add column last_week_id date,
  add column last_week_profit numeric not null default 0;

alter table public.league
  add column trophies int not null default 0,
  add column week_id date,
  add column week_profit numeric not null default 0,
  add column last_week_id date,
  add column last_week_profit numeric not null default 0;

create table public.duels (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references auth.users (id) on delete cascade,
  b uuid references auth.users (id) on delete cascade,
  bot_name text,
  bot_target numeric,
  ranked boolean not null,
  tier int not null default 0,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null default now() + interval '24 hours',
  a_start numeric not null,
  a_last numeric not null,
  b_start numeric not null default 0,
  b_last numeric not null default 0,
  status text not null default 'active' check (status in ('active', 'done')),
  winner uuid,
  a_delta int not null default 0,
  b_delta int not null default 0
);
create index duels_a_idx on public.duels (a, status);
create index duels_b_idx on public.duels (b, status);

create table public.private_leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner uuid references auth.users (id) on delete set null,
  code text not null unique,
  created_at timestamptz not null default now(),
  closed boolean not null default false
);

create table public.league_members (
  league_id uuid not null references public.private_leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id)
);
create index league_members_user_idx on public.league_members (user_id);

create table public.league_bans (
  league_id uuid not null references public.private_leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  until timestamptz not null,
  primary key (league_id, user_id)
);

-- ---------- erişim ----------

create function public.is_league_member(p_league uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from league_members where league_id = p_league and user_id = auth.uid())
$$;

alter table public.ratings enable row level security;
alter table public.duels enable row level security;
alter table public.private_leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.league_bans enable row level security;

create policy "kendi puanı" on public.ratings for select using (user_id = auth.uid());
create policy "kendi kapışmaları" on public.duels for select using (a = auth.uid() or b = auth.uid());
create policy "üye olunan lig" on public.private_leagues for select using (public.is_league_member(id));
create policy "aynı ligin üyeleri" on public.league_members for select using (public.is_league_member(league_id));

revoke all on public.ratings, public.duels, public.private_leagues, public.league_members, public.league_bans from anon, authenticated;
grant select on public.ratings, public.duels, public.private_leagues, public.league_members to authenticated;

alter publication supabase_realtime add table public.duels;

-- ---------- kayıt: hafta devri ve kapışma ilerlemesi ----------

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  name text := btrim(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  if name !~ '^[A-Za-z0-9_ÇĞİÖŞÜçğıöşü]{3,16}$' then
    raise exception 'geçersiz kullanıcı adı';
  end if;
  insert into public.profiles (id, username, username_key) values (new.id, name, public.username_key(name));
  insert into public.ratings (user_id) values (new.id) on conflict do nothing;
  return new;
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
  elsif new_day > 2 then
    was_flagged := true;
    reason := 'Kayıt yeni oyunla başlamıyor';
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
  update duels set a_last = prof where a = uid and status = 'active' and now() < ends_at;
  update duels set b_last = prof where b = uid and status = 'active' and now() < ends_at;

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

-- ---------- kapışma ----------

/** Kapışmayı sonuçlandırır (satır kilitli olmalı). p_forfeit: bu oyuncu yeni oyun başlattı, kaybeder. */
create function public.settle_duel(p_id uuid, p_forfeit uuid default null) returns void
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
begin
  select * into d from duels where id = p_id and status = 'active' for update;
  if not found then return; end if;

  a_score := d.a_last - d.a_start;
  if d.b is null then
    frac := least(1, greatest(0, extract(epoch from (least(now(), d.ends_at) - d.starts_at)) / extract(epoch from (d.ends_at - d.starts_at))));
    b_score := coalesce(d.bot_target, 0) * frac;
  else
    b_score := d.b_last - d.b_start;
    select coalesce(flagged, false) into b_flag from saves where user_id = d.b;
    b_flag := coalesce(b_flag, false);
  end if;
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

  update duels set status = 'done', winner = win,
    a_delta = case when not d.ranked then 0 when win = d.a then 30 when lose = d.a then -20 else 0 end,
    b_delta = case when not d.ranked or d.b is null then 0 when win = d.b then 30 when lose = d.b then -20 else 0 end
  where id = d.id;

  if d.ranked then
    if win is not null then
      insert into ratings (user_id) values (win) on conflict do nothing;
      update ratings set trophies = trophies + 30, wins = wins + 1 where user_id = win;
      update league set trophies = (select trophies from ratings where user_id = win) where user_id = win;
    end if;
    if lose is not null then
      insert into ratings (user_id) values (lose) on conflict do nothing;
      update ratings set trophies = greatest(0, trophies - 20), losses = losses + 1 where user_id = lose;
      update league set trophies = (select trophies from ratings where user_id = lose) where user_id = lose;
    end if;
  end if;
end;
$$;

create function public.resolve_duels() returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r record;
  n int := 0;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  for r in select id from duels where (a = uid or b = uid) and status = 'active' and ends_at <= now() loop
    if exists (select 1 from duels where id = r.id and status = 'active') then
      perform settle_duel(r.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

create function public.find_duel() returns uuid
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
  select * into rt from ratings where user_id = uid;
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

create function public.challenge_friend(p_user uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  mine numeric;
  theirs numeric;
  new_id uuid;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  if p_user = uid then raise exception 'Kendinle kapışamazsın.'; end if;
  if not exists (
    select 1 from league_members m1 join league_members m2 on m1.league_id = m2.league_id
    join private_leagues l on l.id = m1.league_id and not l.closed
    where m1.user_id = uid and m2.user_id = p_user) then
    raise exception 'Yalnızca aynı ligdeki arkadaşınla kapışabilirsin.';
  end if;
  if exists (select 1 from duels where status = 'active' and not ranked
             and ((a = uid and b = p_user) or (a = p_user and b = uid))) then
    raise exception 'Bu arkadaşınla zaten süren bir kapışman var.';
  end if;
  select profit into mine from saves where user_id = uid;
  select profit into theirs from saves where user_id = p_user;
  if mine is null or theirs is null then raise exception 'İki oyuncunun da oyuna başlamış olması gerekir.'; end if;
  insert into duels (a, b, ranked, a_start, a_last, b_start, b_last)
  values (uid, p_user, false, mine, mine, theirs, theirs) returning id into new_id;
  return new_id;
end;
$$;

-- yeni oyun: açık puanlı kapışmalar kaybedilir, 24 saat kapışma yok, kupa puanı korunur
create or replace function public.reset_save() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r record;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  for r in select id from duels where (a = uid or b = uid) and status = 'active' loop
    perform settle_duel(r.id, uid);
  end loop;
  insert into ratings (user_id, last_reset_at) values (uid, now())
  on conflict (user_id) do update set last_reset_at = now();
  delete from saves where user_id = uid;
  delete from league where user_id = uid;
end;
$$;

-- ---------- özel lig ----------

create function public.new_league_code() returns text
language plpgsql volatile as $$
declare
  chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from private_leagues where code = c);
  end loop;
  return c;
end;
$$;

create function public.create_league(p_name text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  nm text := btrim(coalesce(p_name, ''));
  l private_leagues%rowtype;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  if char_length(nm) < 3 or char_length(nm) > 24 then raise exception 'Lig adı 3-24 karakter olmalı.'; end if;
  if (select count(*) from league_members m join private_leagues p on p.id = m.league_id and not p.closed where m.user_id = uid) >= 5 then
    raise exception 'En çok 5 lige üye olabilirsin.';
  end if;
  insert into private_leagues (name, owner, code) values (nm, uid, new_league_code()) returning * into l;
  insert into league_members (league_id, user_id) values (l.id, uid);
  return jsonb_build_object('id', l.id, 'code', l.code);
end;
$$;

create function public.preview_league(p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  l private_leagues%rowtype;
  n int;
begin
  if auth.uid() is null then raise exception 'oturum yok'; end if;
  select * into l from private_leagues where code = upper(btrim(p_code)) and not closed;
  if not found then raise exception 'Lig bulunamadı.'; end if;
  select count(*) into n from league_members where league_id = l.id;
  return jsonb_build_object('id', l.id, 'name', l.name, 'members', n, 'full', n >= 12,
                            'member', exists (select 1 from league_members where league_id = l.id and user_id = auth.uid()));
end;
$$;

create function public.join_league(p_code text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  l private_leagues%rowtype;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  select * into l from private_leagues where code = upper(btrim(p_code)) and not closed for update;
  if not found then raise exception 'Lig bulunamadı.'; end if;
  if exists (select 1 from league_members where league_id = l.id and user_id = uid) then return l.id; end if;
  if exists (select 1 from league_bans where league_id = l.id and user_id = uid and until > now()) then
    raise exception 'Bu ligden çıkarıldığın için 7 gün katılamazsın.';
  end if;
  if (select count(*) from league_members where league_id = l.id) >= 12 then raise exception 'Lig dolu (12 kişi).'; end if;
  if (select count(*) from league_members m join private_leagues p on p.id = m.league_id and not p.closed where m.user_id = uid) >= 5 then
    raise exception 'En çok 5 lige üye olabilirsin.';
  end if;
  insert into league_members (league_id, user_id) values (l.id, uid);
  return l.id;
end;
$$;

create function public.leave_league(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  l private_leagues%rowtype;
  heir uuid;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  select * into l from private_leagues where id = p_id for update;
  if not found then return; end if;
  delete from league_members where league_id = p_id and user_id = uid;
  if l.owner = uid then
    select user_id into heir from league_members where league_id = p_id order by joined_at, user_id limit 1;
    if heir is null then
      update private_leagues set closed = true, owner = null where id = p_id;
    else
      update private_leagues set owner = heir where id = p_id;
    end if;
  elsif not exists (select 1 from league_members where league_id = p_id) then
    update private_leagues set closed = true where id = p_id;
  end if;
end;
$$;

create function public.close_league(p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from private_leagues where id = p_id and owner = auth.uid()) then
    raise exception 'Ligi yalnızca moderatör kapatabilir.';
  end if;
  update private_leagues set closed = true where id = p_id;
  delete from league_members where league_id = p_id;
end;
$$;

/** Geçen haftanın kârı (oyuncu bu hafta hiç kaydetmediyse week_profit geçen haftanınkidir) */
create function public.last_week_of(l league) returns numeric
language sql stable as $$
  select case
    when l.last_week_id = tr_week() - 7 then l.last_week_profit
    when l.week_id = tr_week() - 7 then l.week_profit
    else 0 end
$$;

/** Bu haftanın düşme hattındaki üyeler */
create function public.relegation_set(p_id uuid) returns setof uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  since timestamptz := (tr_week() - 7)::timestamp at time zone 'Europe/Istanbul';
  owner_id uuid;
  bottom uuid[];
begin
  select owner into owner_id from private_leagues where id = p_id;
  if (select count(*) from league_members where league_id = p_id and joined_at < since) < 6 then return; end if;
  select array_agg(user_id) into bottom from (
    select m.user_id
    from league_members m
    left join league lg on lg.user_id = m.user_id
    left join saves s on s.user_id = m.user_id
    where m.league_id = p_id and m.joined_at < since
    order by coalesce(s.flagged, false) desc, coalesce(public.last_week_of(lg), 0) asc, m.joined_at desc
    limit 3) x;
  return query select u from unnest(bottom) u where u is distinct from owner_id;
end;
$$;

create function public.kick_member(p_id uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from private_leagues where id = p_id and owner = auth.uid() and not closed) then
    raise exception 'Yalnızca moderatör çıkarabilir.';
  end if;
  if p_user not in (select relegation_set(p_id)) then
    raise exception 'Yalnızca geçen haftanın düşme hattındaki üyeler çıkarılabilir.';
  end if;
  delete from league_members where league_id = p_id and user_id = p_user;
  insert into league_bans (league_id, user_id, until) values (p_id, p_user, now() + interval '7 days')
  on conflict (league_id, user_id) do update set until = excluded.until;
end;
$$;

create function public.league_standings(p_id uuid)
returns table (user_id uuid, username text, gallery_name text, week_profit numeric, last_week_profit numeric,
               trophies int, flagged boolean, joined_at timestamptz, relegation boolean, is_owner boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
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

create function public.my_leagues()
returns table (id uuid, name text, code text, members bigint, is_owner boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select l.id, l.name, l.code, (select count(*) from league_members x where x.league_id = l.id), l.owner = auth.uid()
  from private_leagues l
  join league_members m on m.league_id = l.id and m.user_id = auth.uid()
  where not l.closed
  order by l.created_at
$$;

-- hesap silinirken moderatörlük devredilir
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  r record;
begin
  if auth.uid() is null then raise exception 'oturum yok'; end if;
  for r in select league_id from public.league_members where user_id = auth.uid() loop
    perform public.leave_league(r.league_id);
  end loop;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ---------- yetkiler ----------

do $$
declare
  f text;
begin
  foreach f in array array[
    'settle_duel(uuid, uuid)', 'relegation_set(uuid)', 'new_league_code()', 'is_league_member(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'find_duel()', 'challenge_friend(uuid)', 'resolve_duels()', 'create_league(text)', 'preview_league(text)',
    'join_league(text)', 'leave_league(uuid)', 'kick_member(uuid, uuid)', 'close_league(uuid)',
    'league_standings(uuid)', 'my_leagues()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
-- RLS politikası is_league_member'ı oturum sahibi adına çağırır
grant execute on function public.is_league_member(uuid) to authenticated;
