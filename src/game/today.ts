// Ana ekrandaki "Bugün" listesi ve günü bitirmeden önceki uyarılar.
import type { PanelKey } from "../components/hub3d/layout";
import type { GameState } from "../types";
import { isAvailable } from "../types";
import { bazaarBlock, weekdayIndex } from "./bazaar";
import { hasCase } from "./cases";
import { EXPO_CYCLE, expoBlock } from "./company";
import { statementLeft } from "./finance";
import { PLATE_BOOK_MAX } from "./plates";

export type TodayLevel = "acil" | "onemli" | "firsat";

export interface TodayItem {
  key: string;
  level: TodayLevel;
  icon: string;
  text: string;
  /** Açılacak ekran; yoksa satır yalnız bilgi verir */
  panel?: PanelKey;
  tab?: string;
  /** Gün biterse kaçacak: ne olacağı */
  lost?: string;
}

const ORDER: Record<TodayLevel, number> = { acil: 0, onemli: 1, firsat: 2 };
export const TODAY_MAX = 10;

/** Bugün yapılacak işler; önemliden önemsize */
export function todayItems(s: GameState): TodayItem[] {
  const out: TodayItem[] = [];
  const add = (i: TodayItem) => out.push(i);

  // ---- duruşma ----
  const open = s.cases.filter((c) => c.status === "acik" && c.openedDay <= s.day);
  const court = open.filter((c) => c.hearingDay === s.day).length;
  if (court)
    add({ key: "durusma", level: "acil", icon: "🏛️", text: court > 1 ? `Bugün ${court} duruşman var` : "Bugün duruşman var", panel: "avukat", lost: "Gitmezsen gıyabında kaybedersin" });
  if (open.some((c) => c.hearingDay === s.day + 1))
    add({ key: "durusma-yarin", level: "firsat", icon: "🏛️", text: "Yarın duruşma var, delil topla", panel: "avukat" });

  // ---- icra: gün bitince süre dolar ----
  const seize = s.inventory.filter((o) => o.legal && o.legalDeadline !== undefined);
  if (seize.length) {
    const last = seize.some((o) => o.legalDeadline! <= s.day + 1);
    add({
      key: "icra",
      level: last ? "acil" : "onemli",
      icon: "⚖️",
      text: seize.length > 1 ? `${seize.length} araç icralık` : `${seize[0].car.brand} ${seize[0].car.model} icralık`,
      panel: "avukat",
      lost: last ? "Araç elinden alınır" : undefined,
    });
  }

  // ---- para ----
  if (s.money < 0) add({ key: "eksi", level: "acil", icon: "🚨", text: "Kasan ekside, araç sat", panel: "galeri" });
  const tax = s.tax.due;
  if (tax) {
    const left = tax.dueDay - s.day;
    if (left < 0) add({ key: "vergi", level: "acil", icon: "🧾", text: "Vergin gecikti", panel: "ofis", tab: "vergi", lost: "Zam işlemeye devam eder" });
    else if (left === 0) add({ key: "vergi", level: "acil", icon: "🧾", text: "Verginin son günü", panel: "ofis", tab: "vergi", lost: "Yarından sonra her gün %1 zam işler" });
    else if (left <= 3) add({ key: "vergi", level: "firsat", icon: "🧾", text: `Vergiye ${left} gün kaldı`, panel: "ofis", tab: "vergi" });
  }
  const st = s.card?.statement;
  if (st && statementLeft(s) > 0) {
    const left = st.dueDay - s.day;
    if (left <= 0) add({ key: "kart", level: "acil", icon: "💳", text: "Kart borcunun son günü", panel: "ofis", tab: "banka", lost: "Faiz biner, hiç ödemediysen kart kilitlenir" });
    else if (left <= 3) add({ key: "kart", level: "firsat", icon: "💳", text: `Kart borcuna ${left} gün kaldı`, panel: "ofis", tab: "banka" });
  }

  // ---- müşteri ve satıcı ----
  const customers = s.customers.filter((c) => {
    const o = s.inventory.find((x) => x.car.id === c.carId);
    return o && isAvailable(o, s.day) && !hasCase(s, { carId: c.carId });
  });
  if (customers.length) {
    const leaving = customers.filter((c) => c.leavesDay <= s.day + 1).length;
    add({
      key: "musteri",
      level: "onemli",
      icon: "🤝",
      text: `${customers.length} müşteri bekliyor`,
      panel: "musteri",
      lost: leaving ? `${leaving} müşteri bekleyemeden gider` : undefined,
    });
  }
  const sellers = s.listings.filter((l) => l.walkIn && !l.negotiationDead);
  if (sellers.length)
    add({
      key: "satici",
      level: "onemli",
      icon: "🚗",
      text: sellers.length > 1 ? `${sellers.length} kişi araç satmaya geldi` : "Biri araç satmaya geldi",
      panel: "musteri",
      lost: sellers.some((l) => l.expiresDay <= s.day + 1) ? "Satıcı gider" : undefined,
    });

  // ---- bugünkü etkinlikler ----
  const bz = s.bazaar;
  if (bz && bz.day === s.day && bz.buyers.length > 0)
    add({ key: "pazar", level: "onemli", icon: "🏪", text: `Tezgâhında ${bz.buyers.length} alıcı var`, panel: "pazar", tab: "pazar", lost: "Tezgâh toplanır" });
  else if (bazaarBlock(s) === null)
    add({ key: "pazar", level: "onemli", icon: "🏪", text: "Oto pazarı kuruldu", panel: "pazar", tab: "pazar", lost: weekdayIndex(s.day) === 6 ? "Pazar haftaya kalır" : undefined });
  if (expoBlock(s) === null && s.inventory.length > 0)
    add({ key: "fuar", level: "onemli", icon: "🏆", text: "Oto fuarı açık", panel: "tesis", tab: "sirket", lost: (s.day - 1) % EXPO_CYCLE === EXPO_CYCLE - 1 ? "Fuar 3 ay sonraya kalır" : undefined });
  if (s.auction && s.auction.day === s.day && s.auction.resolved.length < s.auction.cars.length)
    add({ key: "mezat", level: "onemli", icon: "🔨", text: "Bugün mezat var", panel: "pazar", lost: "Mezat biter" });

  // ---- inşaat ve emlak ----
  const waiting = s.properties.filter((p) => p.kind === "insaat" && p.build?.mode === "kendi" && p.build.endDay === undefined).length;
  if (waiting) add({ key: "insaat", level: "onemli", icon: "🏗️", text: waiting > 1 ? `${waiting} inşaat karar bekliyor` : "İnşaatın karar bekliyor", panel: "borsa", tab: "emlak" });
  const empty = s.properties.reduce((a, p) => a + (p.kind === "apartman" ? (p.flats ?? 0) - (p.rentedFlats ?? 0) : 0), 0);
  if (empty) add({ key: "daire", level: "firsat", icon: "🏢", text: `${empty} dairen boş duruyor`, panel: "borsa", tab: "emlak" });

  // ---- galeri ----
  const unlisted = s.inventory.filter((o) => !o.listed && !o.legal && isAvailable(o, s.day) && !hasCase(s, { carId: o.car.id })).length;
  if (unlisted) add({ key: "ilan", level: "firsat", icon: "📢", text: `${unlisted} araç ilanda değil`, panel: "galeri" });
  const broken = s.inventory.filter((o) => o.car.knownFaults.length > 0 && isAvailable(o, s.day) && !s.jobs.some((j) => j.carId === o.car.id)).length;
  if (broken) add({ key: "ariza", level: "firsat", icon: "🔧", text: `${broken} araç tamir istiyor`, panel: "atolye" });
  const cheap = s.plateOffers?.items.some((p) => p.bargain && p.price <= s.money);
  if (cheap && s.inventory.length > 0 && s.plates.length < PLATE_BOOK_MAX)
    add({ key: "plaka", level: "firsat", icon: "🔖", text: "Noterde ucuz plaka var", panel: "ofis", tab: "noter" });

  // sıralama kararlı: aynı düzeyde eklenme sırası korunur
  out.sort((a, b) => ORDER[a.level] - ORDER[b.level]);

  // acil ya da önemli iş yoksa bir öneri
  if (!out.some((i) => i.level !== "firsat")) {
    if (s.inventory.length === 0) out.unshift({ key: "oneri", level: "firsat", icon: "🛒", text: s.stats.carsBought === 0 ? "İlk aracını al" : "Galerin boş, araç bak", panel: "pazar" });
    else if (out.length === 0)
      out.push(
        s.inventory.length < s.gallerySlots
          ? { key: "oneri", level: "firsat", icon: "🛒", text: "Yerin var, yeni araç bak", panel: "pazar" }
          : { key: "oneri", level: "firsat", icon: "🌙", text: "Acil işin yok, günü bitirebilirsin" }
      );
  }
  return out.slice(0, TODAY_MAX);
}

/** Gün biterse kaçacak işler */
export const lostTonight = (s: GameState): TodayItem[] => todayItems(s).filter((i) => i.lost);
