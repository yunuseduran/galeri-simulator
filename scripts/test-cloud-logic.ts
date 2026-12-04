/** Bulut eşitleme ve kullanıcı adı kuralları. Çalıştırma: npm run test:cloud-logic */
import { reconcile, usernameKey, usernameToEmail, validateUsername } from "../src/game/cloudLogic";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

assert(validateUsername("ab") !== null && validateUsername("a".repeat(17)) !== null && validateUsername("Ali Veli") !== null, "geçersiz adlar");
assert(validateUsername("Şükrü_34") === null, "Türkçe harf ve alt çizgi geçerli");
assert(usernameKey("İSMAİL") === usernameKey("ismail"), "Türkçe büyük-küçük eşit");
assert(usernameKey("IŞIK") === "ışık", "noktasız I küçülünce ı olur");
assert(/^u[0-9a-f]+@oyuncu\.galerisim\.app$/.test(usernameToEmail("Şükrü")) && usernameToEmail("ALİ") === usernameToEmail("ali"), "e-posta ASCII ve tek");
assert(reconcile({ rev: 3, hasSave: true }, null) === "push", "bulutta yok, telefonda var: gönder");
assert(reconcile({ rev: 0, hasSave: false }, { rev: 5, hasSave: true }) === "pull", "yeni telefon: al");
assert(reconcile({ rev: 7, hasSave: true }, { rev: 5, hasSave: true }) === "push" && reconcile({ rev: 4, hasSave: true }, { rev: 5, hasSave: true }) === "pull", "büyük sürüm kazanır");
assert(reconcile({ rev: 5, hasSave: true }, { rev: 5, hasSave: true }) === "none", "eşitse dokunma");
assert(reconcile({ rev: 0, hasSave: false }, null) === "none", "ikisinde de yok");
