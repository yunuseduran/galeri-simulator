/** Danışmanın günlük satış olasılığı (rastgele bir ilanlı araç seçilir, fiyat çarpanıyla çarpılır; simülasyonla ayarlandı).
 *  Günde tek zar: galeri büyüdükçe satış katlanmaz. */
export const DANISMAN_BASE = 0.3;

/** Danışmanın satış olasılığı çarpanı: fiyat oranı makulse 1, pahalılaştıkça düşer */
export function danismanSaleChance(ratio: number): number {
  if (ratio <= 1.1) return 1;
  if (ratio <= 1.2) return 0.5;
  if (ratio <= 1.35) return 0.15;
  return 0;
}
