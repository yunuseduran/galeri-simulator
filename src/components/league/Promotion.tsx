import { useEffect, useState } from "react";
import { baronRoad } from "../../game/baron";
import { currentUser } from "../../game/auth";
import { openCoffee, SHOW_COFFEE } from "../../game/coffee";
import { sfx } from "../../game/sound";
import { promotionStep, TIER_EMOJI, type Tier } from "../../game/tiers";
import { Modal } from "../ui";

const key = () => `galeri-sim-tier-seen-${currentUser() ?? "?"}`;

/** Küme atlayınca "Tebrikler, ligi geçtiniz!" penceresi (bir kez) */
export function PromotionModal({ trophies }: { trophies: number | null }) {
  const [tier, setTier] = useState<Tier | null>(null);

  useEffect(() => {
    if (trophies === null) return;
    let seen: number | null = null;
    try {
      const raw = localStorage.getItem(key());
      seen = raw === null ? null : Number(raw);
    } catch {
      /* depolama kapalı */
    }
    const step = promotionStep(Number.isFinite(seen) ? seen : null, trophies);
    try {
      localStorage.setItem(key(), String(step.seen));
    } catch {
      /* depolama kapalı */
    }
    if (step.show) {
      setTier(step.tier);
      sfx.cash();
      window.dispatchEvent(new CustomEvent("galeri-confetti"));
    }
  }, [trophies]);

  if (!tier) return null;
  const baron = tier.group === "Baron";
  return (
    <Modal title={baron ? "👑 Artık bir Baronsun!" : "🎉 Tebrikler, ligi geçtiniz!"} onClose={() => setTier(null)}>
      <div className="promo-body">
        <div className="promo-tier">
          {TIER_EMOJI[tier.group]} {tier.label}
        </div>
        {baron ? (
          <p>Ligin zirvesindesin. Adın artık tüm sıralamalarda altın rengiyle ve taçla görünecek.</p>
        ) : (
          <p>
            Artık {tier.label} kümesindesin. Baron olmana {baronRoad(trophies ?? tier.min).left.toLocaleString("tr-TR")} kupa
            kaldı, böyle devam!
          </p>
        )}
        {SHOW_COFFEE && (
          <>
            <p className="promo-note">Oyunu beğendiysen geliştiriciye bir kahve ısmarlayarak destek olabilirsin.</p>
            <button
              className="primary"
              onClick={() => {
                sfx.click();
                openCoffee();
              }}
            >
              ☕ Geliştiriciye kahve ısmarla
            </button>
          </>
        )}
        <div className="close-row">
          <button onClick={() => setTier(null)}>Devam et</button>
        </div>
      </div>
    </Modal>
  );
}
