/**
 * Bulut veritabanı testleri: gerçek Supabase veritabanına bağlanır, test kullanıcıları açar,
 * kayıt denetimini ve erişim kurallarını dener, sonunda her şeyi siler.
 * Çalıştırma: npm run test:cloud-db   (ağ ve .env.server.local gerekir)
 */
const crypto = require("crypto");
const { Client } = require("pg");
const pgConfig = require("./pg-env.cjs");

const DOMAIN = "test.galerisim.invalid";
let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed++;
    console.error("✗ " + msg);
  } else console.log("✓ " + msg);
}

function save(day, { money = 0, inv = [], notes = [], loans = [], holdings = {}, profit = 0 } = {}) {
  return {
    version: 1,
    started: true,
    galleryName: "Test Galeri",
    homeCity: 34,
    day,
    money,
    reputation: 50,
    level: 2,
    stats: { totalProfit: profit, carsSold: 1 },
    inventory: inv.map((t) => ({ totalSpent: t })),
    notes: notes.map((r) => ({ remaining: r })),
    loans: loans.map((r) => ({ remaining: r })),
    exchange: { holdings },
  };
}

(async () => {
  const c = new Client(pgConfig());
  await c.connect();
  const users = {};
  const tag = crypto.randomUUID().slice(0, 6).replace(/-/g, "");
  /** Supabase kaydı gibi: kullanıcı adı meta veride gelir, profil tetikleyiciyle açılır */
  async function addUser(n, username) {
    const id = crypto.randomUUID();
    await c.query(
      `insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at)
       values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2, '', $3::jsonb, now(), now())`,
      [id, `${n}-${id.slice(0, 8)}@${DOMAIN}`, JSON.stringify(username === undefined ? {} : { username })]
    );
    users[n] = id;
    return id;
  }
  for (const n of ["a", "b", "c", "e", "f", "g"]) await addUser(n, `Test${n.toUpperCase()}_${tag}`);

  /** `who` kullanıcısı olarak tek sorgu */
  async function as(who, sql, params = []) {
    await c.query("begin");
    try {
      await c.query("set local role authenticated");
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: users[who], role: "authenticated" })]);
      const r = await c.query(sql, params);
      await c.query("commit");
      return r;
    } catch (e) {
      await c.query("rollback");
      throw e;
    }
  }
  const submit = async (who, data, rev) => (await as(who, "select public.submit_save($1::jsonb, $2) as r", [JSON.stringify(data), rev])).rows[0].r;
  const fails = async (fn) => {
    try {
      await fn();
      return false;
    } catch {
      return true;
    }
  };

  try {
    let p = await as("a", "select username from public.profiles where id = $1", [users.a]);
    assert(p.rows[0]?.username === `TestA_${tag}`, "kayıt olunca profil kendiliğinden açılır");
    p = await as("b", "select username from public.profiles where id = $1", [users.a]);
    assert(p.rows.length === 0, "başkasının profili okunamaz");
    assert(await fails(() => addUser("d", `testa_${tag}`)), "alınmış ad (büyük-küçük farklı) yeni hesaba verilmez, hesap da açılmaz");
    assert(await fails(() => addUser("d", "a b")), "geçersiz ad reddedilir");
    assert(await fails(() => addUser("d", undefined)), "adsız (oyun dışından) kayıt reddedilir");
    assert(await fails(() => addUser("d", "Ωmega")), "Türkçe dışı harf reddedilir");

    assert(await fails(() => submit("a", { ...save(1, { money: 1_500_000 }), homeCity: 999 }, 1)), "geçersiz il kodu reddedilir");
    let r = await submit("a", save(1, { money: 1_500_000 }), 1);
    assert(r.status === "ok" && !r.flagged, "ilk kayıt (gün 1, 1,5M) geçer");
    let lg = await as("a", "select * from public.league where user_id = $1", [users.a]);
    assert(lg.rows.length === 1 && lg.rows[0].username === `TestA_${tag}`, "lig satırı yazıldı");

    for (const rev of [2, 3, 4]) r = await submit("a", save(1, { money: 7_000_000 }), rev);
    assert(r.status === "ok" && !r.flagged, "aynı gün üç kez 7M: hepsi aynı tabana göre, işaretsiz (sınır 7,75M)");

    r = await submit("a", save(2, { money: 12_000_000, loans: [5_000_000] }), 5);
    assert(!r.flagged, "kredi çekmek serveti değiştirmez, işaretsiz");
    r = await submit("a", save(3, { inv: [14_000_000] }), 6);
    r = await submit("a", save(4, { inv: [25_000_000] }), 7);
    assert(!r.flagged, "araç alarak büyüme, işaretsiz");
    r = await submit("a", save(5, { money: 30_000_000, profit: 5_000_000 }), 8);
    assert(!r.flagged, "25M'lik aracı 30M'ye satmak işaretsiz");
    r = await submit("a", save(6, { money: 30_000_000, holdings: { BTK: { qty: 1, cost: 10_000_000 } }, notes: [3_000_000] }), 9);
    assert(!r.flagged, "borsa ve senet servete katılır, işaretsiz");

    r = await submit("a", save(4, { money: 30_000_000 }), 3);
    assert(r.status === "stale" && Number(r.rev) === 9 && r.data && r.data.day === 6, "eski sürüm reddedilir, buluttaki kayıt döner");

    r = await submit("c", save(1, { money: 8_000_000 }), 1);
    assert(r.status === "ok" && r.flagged && r.flag_reason, "gün 1'de 8M işaretlenir");

    r = await submit("a", save(2, { money: 1_000_000 }), 10);
    assert(r.flagged, "gün geriye gidince işaretlenir");
    r = await submit("a", save(7, { money: 30_000_000 }), 11);
    assert(r.flagged, "işaret kalıcıdır");

    lg = await as("b", "select user_id from public.league where user_id = any($1)", [[users.a, users.c]]);
    assert(lg.rows.length === 0, "işaretli oyuncular başkasının liginde görünmez");
    lg = await as("a", "select flagged from public.league where user_id = $1", [users.a]);
    assert(lg.rows.length === 1 && lg.rows[0].flagged, "işaretli oyuncu kendi satırını görür");

    const peek = await as("b", "select count(*)::int n from public.saves where user_id = $1", [users.a]);
    assert(peek.rows[0].n === 0, "başkasının kaydı okunamaz");
    assert(await fails(() => as("b", "update public.saves set flagged = false where user_id = $1", [users.a]).then((x) => { if (x.rowCount) throw 0; else throw new Error("0 satır"); }).catch((e) => { if (e === 0) return; throw e; })), "başkasının kaydı değiştirilemez");
    assert(await fails(() => as("b", "insert into public.league(user_id, username) values ($1, 'hile')", [users.b])), "lige doğrudan yazılamaz");
    assert(await fails(() => as("b", "insert into public.saves(user_id, data) values ($1, '{}')", [users.b])), "kayda doğrudan yazılamaz");

    r = await submit("e", save(5, { money: 1_500_000 }), 1);
    assert(r.flagged, "ilk kayıt 2. günden ileride olamaz (sıfırdan büyük gün hilesi)");
    r = await submit("f", save(1, { money: 1_500_000, profit: 20_000_000 }), 1);
    assert(r.flagged, "servet artmadan kâr şişirilemez");

    // borsa: günlük piyasa değeriyle sayılır, yavaş yükselen portföy satılınca işaretlenmez
    let money = 1_000_000;
    let price = 6000;
    r = await submit("g", save(1, { money: 1_500_000 }), 1);
    for (let day = 2; day <= 16; day++) {
      if (day > 2) price = Math.round(price * 1.08);
      const holdings = { DOGE: { qty: 200, cost: 1_200_000 } };
      r = await submit("g", { ...save(day, { money, holdings }), exchange: { holdings, prices: { DOGE: price } } }, day);
    }
    r = await submit("g", save(17, { money: money + 200 * price, profit: 200 * price - 1_200_000 }), 17);
    assert(!r.flagged, "portföy değeri iki haftada 3 katına çıkıp satılınca işaretlenmez");

    await as("a", "select public.reset_save()");
    r = await submit("a", save(6, { money: 1_500_000 }), 12);
    assert(r.flagged, "sıfırlama sonrası ilk kayıt da 2. günden ileride olamaz");
    await as("a", "select public.reset_save()");
    r = await submit("a", save(1, { money: 1_500_000 }), 13);
    assert(r.status === "ok" && !r.flagged, "yeni oyun işareti temizler");

    await as("a", "select public.delete_account()");
    const left = await c.query(
      "select (select count(*) from public.profiles where id=$1)+(select count(*) from public.saves where user_id=$1)+(select count(*) from public.league where user_id=$1)+(select count(*) from auth.users where id=$1) as n",
      [users.a]
    );
    assert(Number(left.rows[0].n) === 0, "hesap silinince tüm veri gider");
  } catch (e) {
    failed++;
    console.error("✗ beklenmeyen hata: " + e.message);
  } finally {
    await c.query(`delete from auth.users where email like '%@${DOMAIN}'`);
    await c.end();
  }
  if (failed) {
    console.error(`\n${failed} TEST BAŞARISIZ`);
    process.exitCode = 1;
  } else console.log("\nTÜM BULUT TESTLERİ GEÇTİ");
})();
