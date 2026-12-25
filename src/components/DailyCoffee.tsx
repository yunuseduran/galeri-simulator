import { useEffect, useState } from "react";
import { coffeeDue, dayStamp, openCoffee, SHOW_COFFEE } from "../game/coffee";
import { sfx } from "../game/sound";
import { Modal } from "./ui";

const KEY = "galeri-coffee-day";
/** Oyun açılınca hemen değil, ana ekran yerleşince çıksın */
const DELAY = 2500;

/** Günün ilk girişinde "geliştiriciye kahve ısmarla" penceresi (mağaza sürümünde kapalı) */
export function DailyCoffee({ gameDay, idle }: { gameDay: number; idle: boolean }) {
  const [open, setOpen] = useState(false);
  const [back, setBack] = useState(0);

  // uygulama kapatılmadan ertesi gün dönülürse de bakılır
  useEffect(() => {
    const h = () => document.visibilityState === "visible" && setBack((n) => n + 1);
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, []);

  useEffect(() => {
    if (!SHOW_COFFEE || !idle || open) return;
    const due = () => {
      try {
        return coffeeDue(localStorage.getItem(KEY), new Date(), gameDay);
      } catch {
        return false; // gösterildiği yazılamazsa her seferinde çıkardı
      }
    };
    if (!due()) return;
    let t = 0;
    const tryOpen = () => {
      // açık bir pencerenin ya da açılış ekranının üstüne çıkmaz, kapanınca dener
      if (document.querySelector(".modal-overlay, .splash")) {
        t = window.setTimeout(tryOpen, 1500);
        return;
      }
      try {
        localStorage.setItem(KEY, dayStamp(new Date()));
      } catch {
        return;
      }
      setOpen(true);
    };
    t = window.setTimeout(tryOpen, DELAY);
    return () => window.clearTimeout(t);
  }, [gameDay, idle, open, back]);

  if (!open) return null;
  const close = () => setOpen(false);
  return (
    <Modal title="☕ Bugün de hoş geldin!" onClose={close}>
      <div className="promo-body">
        <p>Oto Baron'u seviyorsan geliştiricisine bir kahve ısmarlayarak destek olabilirsin.</p>
        <button
          className="primary"
          onClick={() => {
            sfx.click();
            openCoffee();
            close();
          }}
        >
          ☕ Geliştiriciye kahve ısmarla
        </button>
        <p className="promo-note">Tamamen gönüllüdür, oyunda bir karşılığı yoktur. Günde bir kez sorulur.</p>
        <div className="close-row">
          <button onClick={close}>Oyuna devam et</button>
        </div>
      </div>
    </Modal>
  );
}
