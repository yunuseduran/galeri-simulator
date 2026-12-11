import { useMemo, useState } from "react";
import type { Listing } from "../types";
import { FUEL_LABELS } from "../types";
import { EMPTY_QUERY, isFiltering, type ListingQuery, type ListingSort, type QuickFilter } from "../game/listingSearch";

const QUICK: { key: QuickFilter; label: string }[] = [
  { key: "favori", label: "★ Favorilerim" },
  { key: "yeni", label: "🆕 Bugün gelen" },
  { key: "dusen", label: "📉 Fiyatı düşen" },
  { key: "acil", label: "🔥 Acil" },
  { key: "yakin", label: "📍 Yakınımda" },
  { key: "butce", label: "💰 Bütçeme uygun" },
];

const PRICES = [250_000, 500_000, 750_000, 1_000_000, 1_500_000, 2_500_000, 5_000_000, 10_000_000];

/** İlan arama kutusu, hızlı süzgeçler ve ayrıntılı süzgeç */
export function ListingSearch({
  query,
  listings,
  count,
  onChange,
}: {
  query: ListingQuery;
  listings: Listing[];
  count: number;
  onChange: (q: ListingQuery) => void;
}) {
  const [more, setMore] = useState(false);
  const brands = useMemo(
    () => [...new Set(listings.map((l) => l.car.brand))].sort((a, b) => a.localeCompare(b, "tr")),
    [listings]
  );
  const set = (p: Partial<ListingQuery>) => onChange({ ...query, ...p });
  const price = (n: number) => `${(n / 1_000_000).toLocaleString("tr-TR")} Mn ₺`;

  return (
    <div className="market-search">
      <div className="top">
        <input
          type="search"
          value={query.text}
          placeholder="Marka, model, yıl ya da il ara"
          aria-label="İlanlarda ara"
          onChange={(e) => set({ text: e.target.value })}
        />
        <select value={query.sort} aria-label="Sıralama" onChange={(e) => set({ sort: e.target.value as ListingSort })}>
          <option value="yakin">En yakın</option>
          <option value="ucuz">En ucuz</option>
          <option value="yeni">En yeni</option>
          <option value="az-km">En az km</option>
        </select>
        <button aria-expanded={more} onClick={() => setMore(!more)}>
          ⚙️ Filtre
        </button>
      </div>
      <div className="market-chips">
        {QUICK.map((f) => {
          const on = query.quick.includes(f.key);
          return (
            <button
              key={f.key}
              className={on ? "on" : ""}
              aria-pressed={on}
              onClick={() => set({ quick: on ? query.quick.filter((x) => x !== f.key) : [...query.quick, f.key] })}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      {more && (
        <div className="market-more">
          <label>
            Marka
            <select value={query.brand} onChange={(e) => set({ brand: e.target.value })}>
              <option value="">Hepsi</option>
              {brands.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
          <label>
            En düşük fiyat
            <select value={query.minPrice} onChange={(e) => set({ minPrice: Number(e.target.value) })}>
              <option value={0}>Fark etmez</option>
              {PRICES.map((n) => (
                <option key={n} value={n}>
                  {price(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            En yüksek fiyat
            <select value={query.maxPrice} onChange={(e) => set({ maxPrice: Number(e.target.value) })}>
              <option value={0}>Fark etmez</option>
              {PRICES.map((n) => (
                <option key={n} value={n}>
                  {price(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            En eski yıl
            <select value={query.minYear} onChange={(e) => set({ minYear: Number(e.target.value) })}>
              <option value={0}>Fark etmez</option>
              {[2024, 2022, 2020, 2018, 2015, 2010, 2005].map((y) => (
                <option key={y} value={y}>
                  {y} ve üstü
                </option>
              ))}
            </select>
          </label>
          <label>
            En çok km
            <select value={query.maxKm} onChange={(e) => set({ maxKm: Number(e.target.value) })}>
              <option value={0}>Fark etmez</option>
              {[30, 60, 100, 150, 200].map((k) => (
                <option key={k} value={k * 1000}>
                  {k} bin km
                </option>
              ))}
            </select>
          </label>
          <label>
            Yakıt
            <select value={query.fuel} onChange={(e) => set({ fuel: e.target.value as ListingQuery["fuel"] })}>
              <option value="">Hepsi</option>
              {Object.entries(FUEL_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Vites
            <select value={query.gear} onChange={(e) => set({ gear: e.target.value as ListingQuery["gear"] })}>
              <option value="">Hepsi</option>
              <option value="manuel">Manuel</option>
              <option value="otomatik">Otomatik</option>
            </select>
          </label>
        </div>
      )}
      <div className="row between hint">
        <span>{count} ilan</span>
        {isFiltering(query) && (
          <button className="small" onClick={() => onChange(EMPTY_QUERY)}>
            ✖ Temizle
          </button>
        )}
      </div>
    </div>
  );
}
