-- İnceleme düzeltmeleri:
-- * profil, kayıt olurken tetikleyiciyle açılır (yarım kalmış hesap ve ad kaybı olmaz; oyun dışından adsız kayıt engellenir)
-- * kullanıcı adı yalnızca İngilizce + Türkçe harf; küçültme elle eşlenir (istemcideki cloudLogic.ts ile aynı)
-- * kayıt alanları doğrulanır (il 1-81, seviye, itibar...) — bozuk il kodu ligi çökertemez
-- * borsa varlıkları piyasa değeriyle sayılır (dürüst borsa kârı işaretlenmez)
-- * toplam kâr da servet sınırıyla denetlenir
-- * ilk kayıt (ve sıfırlama sonrası) 2. günden ileride olamaz
-- * lig satırı yalnızca değişince yazılır (canlı yayında gereksiz olay olmaz)

drop function if exists public.claim_username(text);

create or replace function public.username_key(p text) returns text
language sql immutable as $$
  select translate(normalize(btrim(p), NFC),
    'ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZ',
    'abcçdefgğhıijklmnoöpqrsştuüvwxyz')
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  name text := btrim(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  if name !~ '^[A-Za-z0-9_ÇĞİÖŞÜçğıöşü]{3,16}$' then
    raise exception 'geçersiz kullanıcı adı';
  end if;
  insert into public.profiles (id, username, username_key) values (new.id, name, public.username_key(name));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.saves add column if not exists profit numeric not null default 0;
alter table public.saves add column if not exists base_profit numeric not null default 0;

/** Servet = kasa + araç maliyetleri + senet alacakları + borsa (piyasa değeri) − kredi borcu */
create or replace function public.wealth_of(d jsonb) returns numeric
language sql immutable as $$
  select
    coalesce((d ->> 'money')::numeric, 0)
    + coalesce((select sum(coalesce((x ->> 'totalSpent')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'inventory') = 'array' then d -> 'inventory' else '[]' end) x), 0)
    + coalesce((select sum(coalesce((x ->> 'remaining')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'notes') = 'array' then d -> 'notes' else '[]' end) x), 0)
    + coalesce((select sum(
                  case when jsonb_typeof(d -> 'exchange' -> 'prices' -> h.k) = 'number'
                       then coalesce((h.v ->> 'qty')::numeric, 0) * (d -> 'exchange' -> 'prices' ->> h.k)::numeric
                       else coalesce((h.v ->> 'cost')::numeric, 0) end)
                from jsonb_each(case when jsonb_typeof(d -> 'exchange' -> 'holdings') = 'object' then d -> 'exchange' -> 'holdings' else '{}' end) as h(k, v)), 0)
    - coalesce((select sum(coalesce((x ->> 'remaining')::numeric, 0))
                from jsonb_array_elements(case when jsonb_typeof(d -> 'loans') = 'array' then d -> 'loans' else '[]' end) x), 0)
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
      -- yeni gün: taban, önceki günün son kaydı olur
      b_day := s.day;
      b_wealth := s.wealth;
      b_profit := s.profit;
    elsif new_day < s.day and not was_flagged then
      was_flagged := true;
      reason := 'Gün geriye gitti';
    end if;
  elsif new_day > 2 then
    -- ilk kayıt (ya da yeni oyun) ileri bir günle başlayamaz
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

  insert into saves as t (user_id, data, rev, day, wealth, profit, base_day, base_wealth, base_profit, flagged, flag_reason, updated_at)
  values (uid, p_data, p_rev, new_day, w, prof, b_day, b_wealth, b_profit, was_flagged, reason, now())
  on conflict (user_id) do update set
    data = excluded.data, rev = excluded.rev, day = excluded.day, wealth = excluded.wealth, profit = excluded.profit,
    base_day = excluded.base_day, base_wealth = excluded.base_wealth, base_profit = excluded.base_profit,
    flagged = excluded.flagged, flag_reason = excluded.flag_reason, updated_at = now();

  select username into pname from profiles where id = uid;
  insert into league as l (user_id, username, gallery_name, home_city, total_profit, cars_sold, reputation, level, day, flagged, updated_at)
  values (uid, coalesce(pname, 'Oyuncu'), left(p_data ->> 'galleryName', 40), city, prof, sold, rep, lvl, new_day, was_flagged, now())
  on conflict (user_id) do update set
    username = excluded.username, gallery_name = excluded.gallery_name, home_city = excluded.home_city,
    total_profit = excluded.total_profit, cars_sold = excluded.cars_sold, reputation = excluded.reputation,
    level = excluded.level, day = excluded.day, flagged = excluded.flagged, updated_at = now()
  where (l.username, l.gallery_name, l.home_city, l.total_profit, l.cars_sold, l.reputation, l.level, l.flagged)
        is distinct from
        (excluded.username, excluded.gallery_name, excluded.home_city, excluded.total_profit, excluded.cars_sold,
         excluded.reputation, excluded.level, excluded.flagged);

  return jsonb_build_object('status', 'ok', 'rev', p_rev, 'flagged', was_flagged, 'flag_reason', reason);
end;
$$;

alter function public.reset_save() set search_path = public, pg_temp;
alter function public.delete_account() set search_path = public, auth, pg_temp;

-- tablolar: yalnızca okuma (RLS ile), yazma yalnızca fonksiyonlardan
revoke all on public.profiles, public.saves, public.league from anon, authenticated;
grant select on public.saves, public.league to authenticated;
grant select on public.league to anon;
grant select on public.profiles to authenticated;
drop policy if exists "profiller herkese açık" on public.profiles;
create policy "yalnız kendi profili" on public.profiles for select using (id = auth.uid());
revoke all on public.app_migrations from anon, authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
