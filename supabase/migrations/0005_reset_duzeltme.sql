-- reset_save: tablo takma adı döngü değişkeniyle çakışıyordu ("r")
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
                             when s.week_id = tr_week() - 7 then s.profit - s.week_start_profit else 0 end
  from saves s where s.user_id = uid and rt.user_id = uid;
  delete from saves where user_id = uid;
  delete from league where user_id = uid;
end;
$$;
