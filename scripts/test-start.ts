/** Standart başlangıç. Çalıştırma: npm run test:start */
import { applyAction, migrateSave, newGameState, START_MONEY } from "../src/game/state";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

const s = newGameState("A", "B", 34);
assert(s.money === 2_000_000 && START_MONEY === 2_000_000 && s.difficulty === "normal", "yeni oyun 2M, normal");
assert(newGameState("A", "B", 34, "zor").money === 2_000_000, "zorluk parayı değiştirmez");
const blank = { ...newGameState("A", "B", 34), started: false };
const n = applyAction(blank, { type: "NEW_GAME", playerName: "A", galleryName: "B", homeCity: 6 });
assert(n.started && n.money === 2_000_000 && n.homeCity === 6 && n.difficulty === "normal", "NEW_GAME zorluksuz başlar");
const old = { ...newGameState("A", "B", 34), difficulty: "kolay" as const };
assert(migrateSave(JSON.parse(JSON.stringify(old)))!.difficulty === "kolay", "eski kaydın zorluğu korunur");
console.log(process.exitCode ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
