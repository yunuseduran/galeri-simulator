/**
 * Fiyatı yüzde kadar değiştirir, 1.000 ₺'ye yuvarlar. Boş (0) kutu boş kalır.
 * Yuvarlama değişikliği yutarsa en az 1.000 ₺ oynatır; 1.000 ₺'nin altına inmez.
 */
export function nudgePrice(value: number, pct: number): number {
  if (value <= 0) return 0;
  let n = Math.round((value * (1 + pct / 100)) / 1000) * 1000;
  if (n === value) n += Math.sign(pct) * 1000;
  return Math.max(1000, n);
}
