// Telefon bildirimleri (yalnız Android ve iPhone uygulamasında): oyuncu gelmezse Baron yolunu hatırlatır.
// Her girişte eski hatırlatmalar silinip yeniden kurulur; o gün giren oyuncuya o gün bildirim gitmez.
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { REMINDER_IDS, reminders } from "./baron";

const OFF_KEY = "galeri-reminders-off";
const CHANNEL = "baron-yolu";

export const canNotify = (): boolean => Capacitor.isNativePlatform();

export function remindersOn(): boolean {
  try {
    return localStorage.getItem(OFF_KEY) !== "1";
  } catch {
    return true;
  }
}

let queue: Promise<unknown> = Promise.resolve();
/** Silme ve kurma üst üste binmesin diye işler sıraya girer */
function enqueue<T>(job: () => Promise<T>, fallback: T): Promise<T> {
  const p = queue.then(job).catch(() => fallback);
  queue = p;
  return p;
}

const clear = () => LocalNotifications.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) });

/** Hatırlatmaları yeniler; izin yoksa ister (Android en çok iki kez, iPhone bir kez sorar). İzin yoksa false. */
export function syncReminders(trophies: number | null): Promise<boolean> {
  if (!canNotify()) return Promise.resolve(false);
  return enqueue(async () => {
    await clear();
    if (!remindersOn()) return false;
    let perm = (await LocalNotifications.checkPermissions()).display;
    if (perm !== "granted" && perm !== "denied") perm = (await LocalNotifications.requestPermissions()).display;
    if (perm !== "granted") return false;
    // bildirim kanalı yalnız Android'de var; iPhone'da bu çağrı hata verir
    if (Capacitor.getPlatform() === "android") {
      await LocalNotifications.createChannel({
        id: CHANNEL,
        name: "Baron yolu",
        description: "Galerini ziyaret etmen için hatırlatmalar",
        importance: 3,
      });
    }
    await LocalNotifications.schedule({
      notifications: reminders(trophies, new Date()).map((r) => ({
        id: r.id,
        title: r.title,
        body: r.body,
        channelId: CHANNEL,
        smallIcon: "ic_stat_baron",
        iconColor: "#F5A524",
        schedule: { at: r.at, allowWhileIdle: true },
        // yoksa eklenti oyuncuyu Android'in alarm izni ekranına gönderir
        isExactNotification: false,
      })),
    });
    return true;
  }, false);
}

export function setReminders(on: boolean, trophies: number | null): Promise<boolean> {
  try {
    if (on) localStorage.removeItem(OFF_KEY);
    else localStorage.setItem(OFF_KEY, "1");
  } catch {
    /* depolama kapalı */
  }
  return syncReminders(trophies);
}

/** Hatırlatmaya dokununca lig ekranı açılır */
export function onReminderTap(open: () => void): () => void {
  if (!canNotify()) return () => {};
  const h = LocalNotifications.addListener("localNotificationActionPerformed", (e) => {
    if (REMINDER_IDS.includes(e.notification.id)) open();
  });
  return () => void h.then((x) => x.remove()).catch(() => {});
}
