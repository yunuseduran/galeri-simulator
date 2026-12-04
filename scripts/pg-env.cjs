// .env.server.local dosyasını okuyup pg bağlantı ayarlarını verir (yalnızca geliştirme).
const fs = require("fs");
const path = require("path");

module.exports = function pgConfig() {
  const file = path.join(__dirname, "..", ".env.server.local");
  if (!fs.existsSync(file)) throw new Error(".env.server.local bulunamadı");
  const env = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2];
  }
  return {
    host: env.PGHOST,
    port: Number(env.PGPORT || 5432),
    user: env.PGUSER,
    password: env.PGPASSWORD,
    database: env.PGDATABASE || "postgres",
    ssl: { rejectUnauthorized: false },
  };
};
