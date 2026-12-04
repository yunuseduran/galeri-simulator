-- Bulut hesap, kayıt ve canlı lig (Aşama A)
-- Oyun kuralları telefonda çalışır; sunucu her kaydı bir öncekiyle karşılaştırır,
-- mantıksız olanı işaretler (işaretli oyuncu ligde görünmez).

-- ---------- tablolar ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  username_key text not null unique,
  created_at timestamptz not null default now()
);

create table public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  rev bigint not null,
  day int not null,
  wealth numeric not null,
  base_day int not null,
  base_wealth numeric not null,
  flagged boolean not null default false,
  flag_reason text,
  updated_at timestamptz not null default now()
);

create table public.league (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  gallery_name text,
  home_city int,
  total_profit numeric not null default 0,
  cars_sold int not null default 0,
  reputation int not null default 0,
  level int not null default 1,
  day int not null default 0,
  flagged boolean not null default false,
  updated_at timestamptz not null default now()
);
create index league_profit_idx on public.league (total_profit desc) where not flagged;

-- ---------- erişim kuralları ----------

alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.league enable row level security;

create policy "profiller herkese açık" on public.profiles for select using (true);
create policy "yalnız kendi kaydı" on public.saves for select using (user_id = auth.uid());
create policy "lig: işaretsizler ve kendin" on public.league for select using (not flagged or user_id = auth.uid());
-- yazma politikası yok: tüm yazma aşağıdaki fonksiyonlardan geçer

revoke insert, update, delete on public.profiles, public.saves, public.league from anon, authenticated;

alter publication supabase_realtime add table public.league;

-- ---------- yardımcılar ----------

create function public.username_key(p text) returns text
language sql immutable as $$
  select lower(translate(p, 'İIŞĞÜÖÇ', 'iışğüöç'))
$$;

/** Servet = kasa + araç maliyetleri + senet alacakları + borsa maliyeti − kredi borcu */
create function public.wealth_of(d jsonb) returns numeric
language sql immutable as $$
  select
    coalesce((d ->> 'money')::numeric, 0)
    + coalesce((select sum(coalesce((x ->> 'totalSpent')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'inventory') = 'array' then d -> 'inventory' else '[]' end) x), 0)
    + coalesce((select sum(coalesce((x ->> 'remaining')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'notes') = 'array' then d -> 'notes' else '[]' end) x), 0)
    + coalesce((select sum(coalesce((v ->> 'cost')::numeric, 0))
                from jsonb_each(case when jsonb_typeof(d -> 'exchange' -> 'holdings') = 'object' then d -> 'exchange' -> 'holdings' else '{}' end) as h(k, v)), 0)
    - coalesce((select sum(coalesce((x ->> 'remaining')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'loans') = 'array' then d -> 'loans' else '[]' end) x), 0)
$$;

-- ---------- oyuncu fonksiyonları ----------

create function public.claim_username(p_username text) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'oturum yok'; end if;
  if p_username !~ '^[[:alnum:]_]{3,16}$' then raise exception 'geçersiz kullanıcı adı'; end if;
  insert into profiles (id, username, username_key) values (uid, p_username, username_key(p_username))
  on conflict (id) do nothing;
end;
$$;

create function public.submit_save(p_data jsonb, p_rev bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  s saves%rowtype;
  new_day int;
  w numeric;
  b_day int := 0;
  b_wealth numeric := 2500000;
  was_flagged boolean := false;
  reason text;
  d int;
  cap numeric;
  pname text;
begin
  if uid is null then raise exception 'oturum yok'; end if;
  if octet_length(p_data::text) > 3000000 then raise exception 'kayıt çok büyük'; end if;
  new_day := (p_data ->> 'day')::int;
  if new_day is null or new_day < 0 then raise exception 'geçersiz kayıt'; end if;
  w := wealth_of(p_data);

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
    if new_day > s.day then
      -- yeni gün: taban, önceki günün son kaydı olur
      b_day := s.day;
      b_wealth := s.wealth;
    elsif new_day < s.day and not was_flagged then
      was_flagged := true;
      reason := 'Gün geriye gitti';
    end if;
  end if;

  d := least(60, greatest(1, new_day - b_day));
  cap := greatest(b_wealth, 0) * power(1.5::numeric, d) + 4000000 * d;
  if w > cap and not was_flagged then
    was_flagged := true;
    reason := 'Servet olağan dışı hızla arttı';
  end if;

  insert into saves as t (user_id, data, rev, day, wealth, base_day, base_wealth, flagged, flag_reason, updated_at)
  values (uid, p_data, p_rev, new_day, w, b_day, b_wealth, was_flagged, reason, now())
  on conflict (user_id) do update set
    data = excluded.data, rev = excluded.rev, day = excluded.day, wealth = excluded.wealth,
    base_day = excluded.base_day, base_wealth = excluded.base_wealth,
    flagged = excluded.flagged, flag_reason = excluded.flag_reason, updated_at = now();

  select username into pname from profiles where id = uid;
  insert into league (user_id, username, gallery_name, home_city, total_profit, cars_sold, reputation, level, day, flagged, updated_at)
  values (
    uid,
    coalesce(pname, 'Oyuncu'),
    left(p_data ->> 'galleryName', 40),
    (p_data ->> 'homeCity')::int,
    coalesce((p_data -> 'stats' ->> 'totalProfit')::numeric, 0),
    coalesce((p_data -> 'stats' ->> 'carsSold')::int, 0),
    coalesce((p_data ->> 'reputation')::int, 0),
    coalesce((p_data ->> 'level')::int, 1),
    new_day,
    was_flagged,
    now()
  )
  on conflict (user_id) do update set
    username = excluded.username, gallery_name = excluded.gallery_name, home_city = excluded.home_city,
    total_profit = excluded.total_profit, cars_sold = excluded.cars_sold, reputation = excluded.reputation,
    level = excluded.level, day = excluded.day, flagged = excluded.flagged, updated_at = now();

  return jsonb_build_object('status', 'ok', 'rev', p_rev, 'flagged', was_flagged, 'flag_reason', reason);
end;
$$;

/** Yeni oyun: kayıt ve işaret silinir */
create function public.reset_save() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'oturum yok'; end if;
  delete from saves where user_id = auth.uid();
  delete from league where user_id = auth.uid();
end;
$$;

/** Hesabı ve tüm verisini siler (mağaza zorunluluğu) */
create function public.delete_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'oturum yok'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.claim_username(text), public.submit_save(jsonb, bigint),
  public.reset_save(), public.delete_account() from public, anon;
grant execute on function public.claim_username(text), public.submit_save(jsonb, bigint),
  public.reset_save(), public.delete_account() to authenticated;
