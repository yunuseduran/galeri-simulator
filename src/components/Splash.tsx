import { useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { splashDone } from "../game/splash";

/**
 * Açılış ekranı: logo büyüyerek gelir, araba vitrine kayar, farlar yanıp söner.
 * Bağlantı sürerken altta "Bağlanıyor…" yazar; dokunulursa hazır olur olmaz geçer.
 */
export function Splash({ ready }: { ready: boolean }) {
  const start = useRef(performance.now());
  const [skipped, setSkipped] = useState(false);
  const [now, setNow] = useState(0);
  const [gone, setGone] = useState(false);
  const done = splashDone({ ready, elapsed: now, skipped });

  useEffect(() => {
    if (done) return;
    const t = window.setInterval(() => setNow(performance.now() - start.current), 100);
    return () => window.clearInterval(t);
  }, [done]);

  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setGone(true), 380);
    return () => window.clearTimeout(t);
  }, [done]);

  if (gone) return null;
  return (
    <div
      className={`splash${done ? " splash-out" : ""}`}
      onClick={() => setSkipped(true)}
      role="status"
      aria-live="polite"
    >
      <div className="splash-inner">
        <Logo size={148} animated />
        <h1 className="splash-title">
          OTO BARON
          <span>GALERİDEN ZİRVEYE</span>
        </h1>
        <p className="splash-sub">{ready ? "Galerin açılıyor…" : "☁️ Bağlanıyor…"}</p>
      </div>
    </div>
  );
}
