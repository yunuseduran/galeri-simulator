// Veritabanı testleri için ortak yardımcılar (gerçek Supabase'e bağlanır; yalnız geliştirme).
const crypto = require("crypto");
const { Client } = require("pg");
const pgConfig = require("./pg-env.cjs");

const DOMAIN = "test.galerisim.invalid";

function createSuite() {
  let failed = 0;
  return {
    assert(cond, msg) {
      if (!cond) {
        failed++;
        console.error("✗ " + msg);
      } else console.log("✓ " + msg);
    },
    fail(msg) {
      failed++;
      console.error("✗ " + msg);
    },
    get failed() {
      return failed;
    },
  };
}

/** Oyun kaydı: kâr kadar kasa artar (servet denetimine takılmasın diye) */
function save(day, { money, profit = 0, homeCity = 34, gallery = "Test Galeri", badges = 0, achievements } = {}) {
  return {
    version: 1,
    started: true,
    galleryName: gallery,
    homeCity,
    day,
    money: money ?? 1_500_000 + profit,
    reputation: 50,
    level: 2,
    stats: { totalProfit: profit, carsSold: 1 },
    inventory: [],
    notes: [],
    loans: [],
    exchange: { holdings: {} },
    achievements: achievements ?? (badges > 0 ? { satis: badges } : {}),
  };
}

async function connect() {
  const c = new Client(pgConfig());
  await c.connect();
  return c;
}

/** Supabase kaydı gibi kullanıcı açar (profil tetikleyiciyle oluşur) */
async function addUser(c, username) {
  const id = crypto.randomUUID();
  await c.query(
    `insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at)
     values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2, '', $3::jsonb, now(), now())`,
    [id, `t-${id.slice(0, 8)}@${DOMAIN}`, JSON.stringify({ username })]
  );
  return id;
}

/** `id` kullanıcısı olarak tek sorgu */
async function as(c, id, sql, params = []) {
  await c.query("begin");
  try {
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: id, role: "authenticated" })]);
    const r = await c.query(sql, params);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
}

async function fails(fn) {
  try {
    await fn();
    return false;
  } catch {
    return true;
  }
}

async function cleanup(c) {
  // test kullanıcılarının kurduğu ligler (sahibi ya da üyesi kalmayan) da silinir
  const ids = (await c.query(`select id from auth.users where email like '%@${DOMAIN}'`)).rows.map((r) => r.id);
  await c.query("delete from private_leagues where owner = any($1)", [ids]);
  await c.query(`delete from auth.users where email like '%@${DOMAIN}'`);
  await c.query("delete from private_leagues l where not exists (select 1 from league_members m where m.league_id = l.id)");
}

module.exports = { createSuite, save, connect, addUser, as, fails, cleanup, DOMAIN };
