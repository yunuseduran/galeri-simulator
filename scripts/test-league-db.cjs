/**
 * Kupa puanı, hafta, kapışma ve özel lig testleri (gerçek Supabase veritabanı).
 * Zaman, saklanan damgalar geriye çekilerek ilerletilir. Sonunda test kullanıcıları silinir.
 * Çalıştırma: npm run test:league-db
 */
const crypto = require("crypto");
const { createSuite, save, connect, addUser, as, fails, cleanup } = require("./db-test-helpers.cjs");

const t = createSuite();
const { assert } = t;

(async () => {
  const c = await connect();
  const tag = crypto.randomUUID().slice(0, 5).replace(/-/g, "");
  const U = {};
  const mk = async (n) => (U[n] = await addUser(c, `L${n}_${tag}`));
  const submit = async (n, data, rev) => (await as(c, U[n], "select public.submit_save($1::jsonb, $2) r", [JSON.stringify(data), rev])).rows[0].r;
  const rpc = async (n, fn, ...args) => {
    const ph = args.map((_, i) => `$${i + 1}`).join(", ");
    return (await as(c, U[n], `select public.${fn}(${ph}) r`, args)).rows[0].r;
  };
  const q = (sql, p) => c.query(sql, p); // postgres olarak (zamanı geri çekmek için)
  const trophies = async (n) => Number((await q("select trophies from ratings where user_id=$1", [U[n]])).rows[0]?.trophies ?? 0);
  const old = (n, hours) => q("update saves set updated_at = now() - make_interval(hours => $2) where user_id = $1", [U[n], hours]);
  // kapışmayı bitir: başlangıç günü değişmesin (günlük sınır sayımı için) — yalnız 1 dk geri, bitiş az önce
  const endDuel = (id) =>
    q("update duels set starts_at = now() - interval '1 minute', ends_at = now() - interval '1 second' where id = $1", [id]);
  const duel = async (id) => (await q("select * from duels where id = $1", [id])).rows[0];

  try {
    // ---- küme ----
    const tiers = (await q("select public.tier_of(x) t from unnest(array[0,299,300,899,900,2699,2700,9999]) x")).rows.map((r) => r.t);
    assert(JSON.stringify(tiers) === "[0,0,1,2,3,8,9,9]", "tier_of sınırları");

    // ---- hafta ----
    await mk("w");
    await submit("w", save(1, { profit: 0 }), 1);
    await submit("w", save(2, { profit: 1_000_000 }), 2);
    let lg = (await q("select week_profit from league where user_id=$1", [U.w])).rows[0];
    assert(Number(lg.week_profit) === 1_000_000, "haftalık kâr bu haftanın kazancı");
    await q("update saves set week_id = week_id - 7 where user_id=$1", [U.w]);
    await submit("w", save(3, { profit: 1_400_000 }), 3);
    lg = (await q("select week_profit, last_week_profit from league where user_id=$1", [U.w])).rows[0];
    assert(Number(lg.week_profit) === 400_000 && Number(lg.last_week_profit) === 1_000_000, "hafta devri: geçen hafta 1M, bu hafta 400k");
    await rpc("w", "reset_save");
    await submit("w", save(1, { profit: 50_000 }), 4);
    lg = (await q("select week_profit from league where user_id=$1", [U.w])).rows[0];
    assert(Number(lg.week_profit) === 50_000, "yeni oyundan sonra haftalık kâr eksiye düşmez");

    // ---- kapışma ----
    for (const n of ["a", "b", "cc", "d", "e", "f"]) {
      await mk(n);
      await submit(n, save(1, { profit: 0 }), 1);
    }
    await q("update ratings set trophies = 1200 where user_id = $1", [U.d]);
    // yalnızca b havuzda olsun: diğerleri 3 gün önce oynamış
    for (const n of ["a", "cc", "d", "e", "f", "w"]) await old(n, 72);

    let id = await rpc("a", "find_duel");
    let d = await duel(id);
    assert(d.b === U.b && d.ranked && d.status === "active", "aynı kümeden son 48 saatte oynamış rakip seçildi (eski ve üst küme seçilmedi)");
    assert(await fails(() => rpc("a", "find_duel")), "açık puanlı kapışma varken yenisi açılamaz");
    const e1 = await rpc("e", "find_duel");
    assert((await duel(e1)).b === U.b, "b ikinci kez rakip seçilebilir");
    const f1 = await rpc("f", "find_duel");
    assert((await duel(f1)).b === null && (await duel(f1)).bot_name, "b 2 kapışmadayken üçüncüye verilmez: yapay zekâ rakip");

    await submit("a", save(2, { profit: 200_000 }), 2);
    await submit("b", save(2, { profit: 100_000 }), 2);
    await q("update ratings set trophies = 10 where user_id=$1", [U.b]);
    await endDuel(id);
    await submit("b", save(3, { profit: 900_000 }), 3);
    assert(Number((await duel(id)).b_last) === 100_000, "süre bittikten sonraki kayıt kapışmayı etkilemez");
    const n1 = await rpc("a", "resolve_duels");
    const n2 = await rpc("b", "resolve_duels");
    d = await duel(id);
    assert(d.status === "done" && d.winner === U.a && n1 === 1 && n2 === 0, "daha çok kâr eden kazanır, sonuç bir kez işlenir");
    assert((await trophies("a")) === 30 && (await trophies("b")) === 0, "kazanan +30, kaybeden −20 ama 0'ın altına inmez");
    const lgA = (await q("select trophies from league where user_id=$1", [U.a])).rows[0];
    assert(Number(lgA.trophies) === 30, "lig satırında kupa puanı güncel");

    // günlük sınır: a bugün 1 kapışma açtı, 2 daha açabilir
    for (let i = 0; i < 2; i++) {
      const x = await rpc("a", "find_duel");
      await endDuel(x);
      await rpc("a", "resolve_duels");
    }
    assert(await fails(() => rpc("a", "find_duel")), "günde 3'ten fazla puanlı kapışma açılamaz");

    // yapay zekâ rakibe karşı galibiyet
    await q("update duels set bot_target = 100000 where id = $1", [f1]);
    await submit("f", save(2, { profit: 250_000 }), 2);
    await endDuel(f1);
    await rpc("f", "resolve_duels");
    assert((await duel(f1)).winner === U.f && (await trophies("f")) === 30, "yapay zekânın hedefini geçen kazanır");

    // kapışma sırasında işaretlenen kaybeder
    await submit("e", save(2, { profit: 500_000 }), 2);
    await q("update saves set flagged = true, flag_reason = 'test' where user_id = $1", [U.e]);
    await endDuel(e1);
    await rpc("b", "resolve_duels");
    assert((await duel(e1)).winner === U.b, "işaretlenen taraf kârı yüksek olsa da kaybeder");
    assert(await fails(() => rpc("e", "find_duel")), "işaretli oyuncu kapışma açamaz");

    // yeni oyun açık kapışmayı kaybettirir ve 24 saat kapışma yok
    await old("b", 1);
    const g1 = await rpc("cc", "find_duel");
    await rpc("cc", "reset_save");
    assert((await duel(g1)).status === "done" && (await duel(g1)).winner !== U.cc, "yeni oyun açık kapışmayı kaybettirir");
    await submit("cc", save(1, { profit: 0 }), 5);
    assert(await fails(() => rpc("cc", "find_duel")), "yeni oyundan sonra 24 saat kapışma açılamaz");

    // erişim
    const peek = await as(c, U.d, "select count(*)::int n from duels where id = $1", [id]);
    assert(peek.rows[0].n === 0, "başkasının kapışması görünmez");

    // ---- özel lig ----
    const owner = await mk("o");
    await submit("o", save(1), 1);
    const lgInfo = await rpc("o", "create_league", "Kanka Ligi");
    assert(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(lgInfo.code), "davet kodu 6 karakter, karışmayan harfler");
    const LID = lgInfo.id;
    const prev = await rpc("a", "preview_league", lgInfo.code.toLowerCase());
    assert(prev.name === "Kanka Ligi" && Number(prev.members) === 1 && !prev.full, "önizleme: ad ve üye sayısı (kod küçük harfle de)");
    assert(await fails(() => as(c, U.a, "select public.league_standings($1)", [LID])), "üye olmayan sıralamayı göremez");
    const vis = await as(c, U.a, "select (select count(*) from private_leagues where id=$1)::int + (select count(*) from league_members where league_id=$1)::int n", [LID]);
    assert(vis.rows[0].n === 0, "üye olmayan lig ve üyelerini göremez");

    const members = [];
    for (let i = 1; i <= 11; i++) {
      const n = `m${i}`;
      await mk(n);
      await submit(n, save(1), 1);
      await rpc(n, "join_league", lgInfo.code);
      members.push(n);
    }
    await mk("x");
    assert(await fails(() => rpc("x", "join_league", lgInfo.code)), "12 üyeden sonra katılınamaz");
    for (let i = 0; i < 5; i++) await rpc("x", "create_league", `Lig ${i}`);
    assert(await fails(() => rpc("x", "create_league", "Altıncı")), "bir oyuncu en çok 5 ligde olabilir");

    // düşme hattı: 7 eski üye (moderatör dahil) — geçen hafta kârları
    const lastWeek = async (n, profit) =>
      q(
        `update league set last_week_id = date_trunc('week', now() at time zone 'Europe/Istanbul')::date - 7,
                last_week_profit = $2 where user_id = $1`,
        [U[n], profit]
      );
    const veterans = ["m1", "m2", "m3", "m4", "m5", "m6"];
    for (const n of [...veterans, "o"]) {
      await q("update league_members set joined_at = now() - interval '15 days' where league_id = $1 and user_id = $2", [LID, U[n]]);
    }
    const profits = { m1: 1e6, m2: 3e6, m3: 4e6, m4: 5e6, m5: 6e6, m6: 7e6, o: 2e6 };
    for (const [n, p] of Object.entries(profits)) await lastWeek(n, p);
    let st = (await as(c, U.m4, "select * from public.league_standings($1)", [LID])).rows;
    const line = st.filter((r) => r.relegation).map((r) => r.user_id).sort();
    assert(JSON.stringify(line) === JSON.stringify([U.m1, U.m2].sort()), "moderatör son 3'teyse hat 2 kişi (1M ve 3M), yeni üyeler hesaba girmez");
    assert(st.length === 12 && st.find((r) => r.user_id === U.o).is_owner, "sıralamada 12 üye ve moderatör işareti");
    assert(await fails(() => rpc("o", "kick_member", LID, U.m4)), "hat dışındaki üye çıkarılamaz");
    assert(await fails(() => rpc("m4", "kick_member", LID, U.m1)), "moderatör olmayan çıkaramaz");
    await rpc("o", "kick_member", LID, U.m1);
    assert(await fails(() => rpc("m1", "join_league", lgInfo.code)), "çıkarılan 7 gün katılamaz");
    await q("update league_bans set until = now() - interval '1 minute' where user_id = $1", [U.m1]);
    await rpc("m1", "join_league", lgInfo.code);
    st = (await as(c, U.o, "select * from public.league_standings($1)", [LID])).rows;
    assert(st.some((r) => r.user_id === U.m1), "yasak bitince tekrar katılır");

    // 5 eski üye: hat yok
    for (const n of ["m5", "m6"]) await rpc(n, "leave_league", LID);
    st = (await as(c, U.o, "select * from public.league_standings($1)", [LID])).rows;
    assert(!st.some((r) => r.relegation), "6'dan az eski üyede düşme hattı yok");

    // işaretli üye en altta
    for (const n of ["m5", "m6"]) {
      await rpc(n, "join_league", lgInfo.code);
      await q("update league_members set joined_at = now() - interval '15 days' where league_id = $1 and user_id = $2", [LID, U[n]]);
    }
    await q("update saves set flagged = true where user_id = $1", [U.m6]);
    await q("update league set flagged = true where user_id = $1", [U.m6]);
    st = (await as(c, U.o, "select * from public.league_standings($1)", [LID])).rows;
    assert(st.find((r) => r.user_id === U.m6).relegation && st.find((r) => r.user_id === U.m6).flagged, "işaretli üye (7M kârı olsa da) düşme hattında");

    // arkadaş kapışması
    const fr = await rpc("m2", "challenge_friend", U.m3);
    assert((await duel(fr)).ranked === false, "ligdeki arkadaşa puansız kapışma");
    assert(await fails(() => rpc("m2", "challenge_friend", U.d)), "ortak lig yoksa arkadaş kapışması yok");
    const before = await trophies("m2");
    await submit("m2", save(2, { profit: 300_000 }), 2);
    await endDuel(fr);
    await rpc("m2", "resolve_duels");
    assert((await trophies("m2")) === before, "dostluk kapışması puanı değiştirmez");

    // moderatör ayrılınca en eski üye moderatör; son üye ayrılınca lig kapanır
    await rpc("o", "leave_league", LID);
    const newOwner = (await q("select owner from private_leagues where id = $1", [LID])).rows[0].owner;
    assert([U.m2, U.m3, U.m4].includes(newOwner), "moderatör ayrılınca en eski üye moderatör olur");
    const solo = await rpc("d", "create_league", "Tek");
    await rpc("d", "leave_league", solo.id);
    assert((await q("select closed from private_leagues where id = $1", [solo.id])).rows[0].closed, "son üye ayrılınca lig kapanır");
    const mine = (await as(c, U.m2, "select * from public.my_leagues()")).rows;
    assert(mine.length === 1 && mine[0].name === "Kanka Ligi" && Number(mine[0].members) >= 10, "my_leagues: ligim ve üye sayısı");
  } catch (e) {
    t.fail("beklenmeyen hata: " + e.message);
  } finally {
    await cleanup(c);
    const left = await c.query("select count(*)::int n from auth.users where email like '%@test.galerisim.invalid'");
    if (left.rows[0].n !== 0) t.fail("test kullanıcıları silinmedi");
    await c.end();
  }
  if (t.failed) {
    console.error(`\n${t.failed} TEST BAŞARISIZ`);
    process.exitCode = 1;
  } else console.log("\nTÜM LİG TESTLERİ GEÇTİ");
})();
