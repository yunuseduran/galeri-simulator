/** Hatırlatmalar Android'de ve iPhone'da kurulur. Çalıştırma: npm run test:notify */
import { fake } from "@capacitor/core";
import { syncReminders } from "../src/game/notify";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

async function main() {
  fake.platform = "android";
  assert((await syncReminders(870)) && fake.scheduled.length === 6, "Android: 6 hatırlatma kurulur");
  assert(fake.channels.join() === "baron-yolu", "Android: bildirim kanalı açılır");

  fake.platform = "ios";
  fake.scheduled = [];
  fake.channels = [];
  assert((await syncReminders(870)) && fake.scheduled.length === 6, "iPhone: 6 hatırlatma kurulur");
  assert(fake.channels.length === 0, "iPhone: kanal açılmaya çalışılmaz");

  fake.permission = "denied";
  assert(!(await syncReminders(870)) && fake.scheduled.length === 0, "iPhone: izin yoksa hatırlatma kurulmaz");

  fake.platform = "web";
  fake.permission = "granted";
  assert(!(await syncReminders(870)) && fake.scheduled.length === 0, "web: bildirim yok");
}
void main();
