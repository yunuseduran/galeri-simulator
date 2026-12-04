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
const WARMUP = 60; // sıfırlamadan sonra sayılmayan kare: gölgelendirici derleme, panel kapanışı
const SLOW_WINDOWS = 2; // art arda bu kadar yavaş pencere olmadan kalite düşmez

export function createQualityGovernor() {
  let quality: Quality = 0;
  let sum = 0;
  let count = 0;
  let skip = WARMUP;
  let slow = 0;
  const reset = () => {
    sum = 0;
    count = 0;
    skip = WARMUP;
    slow = 0;
  };
  return {
    sample(frameMs: number): Quality {
      if (frameMs > IGNORE_MS) return quality;
      if (skip > 0) {
        skip--;
        return quality;
      }
      sum += frameMs;
      count++;
      if (count >= WINDOW) {
        slow = sum / count > SLOW_MS ? slow + 1 : 0;
        if (slow >= SLOW_WINDOWS && quality < 2) {
          quality = (quality + 1) as Quality;
          slow = 0;
        }
        sum = 0;
        count = 0;
      }
      return quality;
    },
    reset,
  };
}
