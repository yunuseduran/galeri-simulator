/** supabase/migrations altındaki henüz uygulanmamış SQL dosyalarını sırayla çalıştırır. */
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const pgConfig = require("./pg-env.cjs");

(async () => {
  const c = new Client(pgConfig());
  await c.connect();
  await c.query(`create table if not exists public.app_migrations (name text primary key, applied_at timestamptz default now());
                 alter table public.app_migrations enable row level security;`);
  const done = new Set((await c.query("select name from public.app_migrations")).rows.map((r) => r.name));
  const dir = path.join(__dirname, "..", "supabase", "migrations");
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    process.stdout.write(`→ ${name} ... `);
    try {
      await c.query("begin");
      await c.query(fs.readFileSync(path.join(dir, name), "utf8"));
      await c.query("insert into public.app_migrations(name) values ($1)", [name]);
      await c.query("commit");
      console.log("tamam");
    } catch (e) {
      await c.query("rollback");
      console.log("HATA");
      console.error(e.message);
      process.exitCode = 1;
      break;
    }
  }
  await c.end();
})();
