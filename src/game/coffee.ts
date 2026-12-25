// Geliştiriciye kahve bağışı (Shopier ürün sayfası).
// Mağaza sürümünde (VITE_STORE_BUILD=1) gizlenir: Apple/Google, uygulama dışı ödemeye yönlendiren
// bağış linklerini genelde kabul etmez. Web ve test sürümlerinde görünür.
export const COFFEE_URL = "https://www.shopier.com/yedsoft/48218396";
export const SHOW_COFFEE = import.meta.env?.VITE_STORE_BUILD !== "1";

export function openCoffee(): void {
  window.open(COFFEE_URL, "_blank", "noopener,noreferrer");
}

/** Telefonun yerel tarihi: "2026-12-25" */
export function dayStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Günlük kahve penceresi: her takvim gününde bir kez, oyunun ilk gününde hiç */
export function coffeeDue(last: string | null, now: Date, gameDay: number): boolean {
  return gameDay >= 2 && last !== dayStamp(now);
}
