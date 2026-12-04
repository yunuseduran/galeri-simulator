/** 3D sahnenin ne zaman çizileceği ve zayıf cihazda kalitenin ne zaman düşeceği */

export function shouldRender(s: { panelOpen: boolean; flying: boolean; hidden: boolean }): boolean {
  if (s.hidden) return false;
  return !s.panelOpen || s.flying;
}

/** 0: gölge + piksel oranı ≤2 · 1: gölgesiz · 2: gölgesiz + piksel oranı 1 */
export type Quality = 0 | 1 | 2;

const WINDOW = 120; // örnek
const SLOW_MS = 33.4; // 30 kare/sn altı
const IGNORE_MS = 250; // arka plandan dönüş, yükleme takılması

export function createQualityGovernor() {
  let quality: Quality = 0;
  let sum = 0;
  let count = 0;
  const reset = () => {
    sum = 0;
    count = 0;
  };
  return {
    sample(frameMs: number): Quality {
      if (frameMs > IGNORE_MS) return quality;
      sum += frameMs;
      count++;
      if (count >= WINDOW) {
        if (sum / count > SLOW_MS && quality < 2) quality = (quality + 1) as Quality;
        reset();
      }
      return quality;
    },
    reset,
  };
}
