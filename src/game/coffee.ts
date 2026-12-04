// Geliştiriciye kahve bağışı (Shopier ürün sayfası).
// Mağaza sürümünde (VITE_STORE_BUILD=1) gizlenir: Apple/Google, uygulama dışı ödemeye yönlendiren
// bağış linklerini genelde kabul etmez. Web ve test sürümlerinde görünür.
export const COFFEE_URL = "https://www.shopier.com/yedsoft/48218396";
export const SHOW_COFFEE = import.meta.env?.VITE_STORE_BUILD !== "1";

export function openCoffee(): void {
  window.open(COFFEE_URL, "_blank", "noopener,noreferrer");
}
