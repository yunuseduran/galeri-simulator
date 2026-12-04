/** Dar ekranda üst çubuk için: 10 milyondan büyük tutarlar kısaltılır */
export function compactMoney(n: number): string {
  const abs = Math.abs(n);
  if (abs < 10_000_000) return n.toLocaleString("tr-TR") + " ₺";
  const [unit, label] = abs >= 1e12 ? [1e12, "Tn"] : abs >= 1e9 ? [1e9, "Mr"] : [1e6, "Mn"];
  return `${(n / unit).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} ${label} ₺`;
}
