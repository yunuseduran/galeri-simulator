// Para: ticari kart, vergi takvimi, vadeli mevduat, taksi plakası ve aylık gelir-gider dökümü.
import type { FinanceCat, GameState, TaxiKind } from "../types";
import { roundMoney, uid } from "./rng";

export type Rnd = () => number;
export type LogFn = (text: string, amount?: number, kind?: "info" | "gelir" | "gider" | "olay" | "uyari") => void;

const money = (n: number) => n.toLocaleString("tr-TR") + " ₺";

// ---------- Takvim: 1 ay = 28 gün ----------
export const MONTH_DAYS = 28;
/** Ayın günü 1–28 */
export const monthDay = (day: number): number => ((day - 1) % MONTH_DAYS) + 1;
export const monthOf = (day: number): number => Math.floor((day - 1) / MONTH_DAYS);

// ---------- Gelir-gider dökümü ----------
export const FINANCE_LABELS: Record<FinanceCat, string> = {
  satis: "Araç satışı",
  alim: "Araç alımı",
  masraf: "Tamir, yol, ilan, plaka",
  dukkan: "Dükkânlar ve kiralık araç",
  yatirim: "Yatırımlar",
  sabit: "Kira ve maaşlar",
  kredi: "Kredi ve kart",
  vergi: "Vergi",
  diger: "Diğer (ödül, hukuk...)",
};

const ACTION_CAT: Record<string, FinanceCat> = {
  CUSTOMER_DEAL: "satis",
  WHOLESALE: "satis",
  EXPORT_SELL: "satis",
  BAZAAR_SELL: "satis",
  BUY: "alim",
  AUCTION_BUY: "alim",
  EXPERTISE: "masraf",
  LEGAL_CHECK: "masraf",
  START_JOB: "masraf",
  TRAVEL: "masraf",
  PUBLISH_LISTING: "masraf",
  PLATE_BUY: "masraf",
  PLATE_CUSTOM: "masraf",
  PLATE_DETACH: "masraf",
  BAZAAR_OPEN: "masraf",
  BUILD_FACILITY: "dukkan",
  EX_BUY: "yatirim",
  EX_SELL: "yatirim",
  DEPOSIT_OPEN: "yatirim",
  DEPOSIT_BREAK: "yatirim",
  TAXI_BUY: "yatirim",
  TAXI_SELL: "yatirim",
  TAKE_LOAN: "kredi",
  PAYOFF_LOAN: "kredi",
  CARD_PAY: "kredi",
  TAX_PAY: "vergi",
  ESTATE_BUY: "yatirim",
  ESTATE_SELL: "yatirim",
  FLAT_SELL: "yatirim",
  BUILD_STAGE: "yatirim",
  FLAT_PRESELL: "yatirim",
  BRANCH_OPEN: "dukkan",
};

/** Para hareketini döküme işler (kasayı değiştirmez) */
export function book(s: GameState, cat: FinanceCat, amount: number): void {
  if (!s.finance || !amount) return;
  s.finance.cur[cat] = (s.finance.cur[cat] ?? 0) + amount;
}

const bookTotal = (f: Partial<Record<FinanceCat, number>>) => Object.values(f).reduce((a, b) => a + (b ?? 0), 0);
export const financeNet = bookTotal;

/** Her eylemden sonra: kasadaki değişimin kalanını eylemin kategorisine yazar, araç kârını vergi matrahına ekler */
export function settleBooks(prev: GameState, next: GameState, actionType: string): void {
  if (!next.finance || !next.tax) return;
  const before = prev.finance && prev.finance.month === next.finance.month ? bookTotal(prev.finance.cur) : 0;
  const rest = next.money - prev.money - (bookTotal(next.finance.cur) - before);
  book(next, ACTION_CAT[actionType] ?? "diger", rest);
  const gain = next.stats.totalProfit - prev.stats.totalProfit;
  next.tax.monthProfit += gain;
  const k = (next.finance.kpi = next.finance.kpi ?? { sold: 0, profit: 0 });
  k.sold += next.stats.carsSold - prev.stats.carsSold;
  k.profit += gain;
}

/** Eksik alanları doldurur: eski kayıtta vergi ve kart bugünden başlar */
export function ensureFinance(s: GameState): void {
  s.card = s.card ?? null;
  s.tax = s.tax ?? { monthProfit: 0, due: null };
  s.finance = s.finance ?? { month: monthOf(s.day), cur: {}, prev: {} };
  s.deposits = s.deposits ?? [];
  s.taxis = s.taxis ?? [];
  s.taxiPrices = s.taxiPrices ?? { servis: TAXI_DEFS.servis.base, minibus: TAXI_DEFS.minibus.base, taksi: TAXI_DEFS.taksi.base };
}

// ---------- Ticari kart ----------
export const CARD_MIN_SALES = 5;
export const CARD_MIN_REP = 45;
export const CARD_MAX_LIMIT = 800_000;
export const CARD_MIN_RATIO = 0.25;
export const CARD_POINTS = 0.01;

export function cardLimit(s: GameState): number {
  return Math.min(CARD_MAX_LIMIT, 100_000 + s.reputation * 3000 + Math.min(100, s.stats.carsSold) * 4000);
}

export function cardBlock(s: GameState): string | null {
  if (s.stats.carsSold < CARD_MIN_SALES) return `Kart için ${CARD_MIN_SALES} araç satmalısın (${s.stats.carsSold}/${CARD_MIN_SALES}).`;
  if (s.reputation < CARD_MIN_REP) return `Kart için en az ${CARD_MIN_REP} itibar gerekir.`;
  return null;
}

/** Ekstrenin kalan borcu */
export const statementLeft = (s: GameState): number => (s.card?.statement ? s.card.statement.amount - s.card.statement.paid : 0);
/** Kartın toplam borcu */
export const cardDebt = (s: GameState): number => (s.card ? s.card.spent + s.card.carry + statementLeft(s) : 0);
/** Kartla harcanabilecek tutar (anahtar kapalı ya da kart kilitliyse 0) */
export function cardRoom(s: GameState): number {
  return s.card && s.card.on && !s.card.locked ? Math.max(0, s.card.limit - cardDebt(s)) : 0;
}

/** Küçük masraf nakit ya da kartla karşılanabilir mi */
export const canSpend = (s: GameState, cost: number): boolean => cost <= 0 || cardRoom(s) >= cost || s.money >= cost;

/** Küçük masrafı öder: kart açıksa karttan, olmazsa nakitten. Ödenemezse null (hiçbir şey değişmez). */
export function spend(s: GameState, cost: number): "kart" | "nakit" | null {
  if (cost <= 0) return "nakit";
  if (cardRoom(s) >= cost) {
    s.card!.spent += cost;
    return "kart";
  }
  if (s.money < cost) return null;
  s.money -= cost;
  return "nakit";
}

/** Kart borcu öder: önce ekstre, sonra devreden, sonra dönem içi. Ödenen tutarı döner. */
export function payCard(s: GameState, amount: number): number {
  const c = s.card;
  if (!c) return 0;
  const want = Math.min(Math.floor(amount), cardDebt(s));
  if (!(want > 0) || s.money < want) return 0;
  let left = want;
  if (c.statement) {
    const p = Math.min(left, c.statement.amount - c.statement.paid);
    c.statement.paid += p;
    left -= p;
    if (c.statement.paid >= c.statement.amount) {
      // süresinde tam ödendi: o dönemin harcamasının %1'i geri döner
      s.money += Math.round(c.statement.fresh * CARD_POINTS);
      c.statement = null;
    }
  }
  const p2 = Math.min(left, c.carry);
  c.carry -= p2;
  left -= p2;
  c.spent -= left;
  s.money -= want;
  if (cardDebt(s) <= 0) c.locked = false;
  return want;
}

function cardDayEnd(s: GameState, log: LogFn): void {
  const c = s.card;
  if (!c) return;
  if (monthDay(s.day) === 1) {
    c.limit = cardLimit(s);
    const amount = c.spent + c.carry;
    if (amount > 0) {
      c.statement = { amount, paid: 0, dueDay: s.day + 6, fresh: c.spent };
      c.spent = 0;
      c.carry = 0;
      log(`💳 Kart ekstren kesildi: ${money(amount)}. Son ödeme ayın 7'si.`, undefined, "olay");
    }
  }
  const st = c.statement;
  if (!st) return;
  const left = st.amount - st.paid;
  if (s.day === st.dueDay - 2) log(`💳 Kart borcunun son ödemesine 2 gün kaldı: ${money(left)}.`, undefined, "uyari");
  else if (s.day === st.dueDay) log(`💳 Bugün kartın son ödeme günü: ${money(left)}. Ofis ekranından öde.`, undefined, "uyari");
  else if (s.day > st.dueDay) {
    const enough = st.paid >= st.amount * CARD_MIN_RATIO;
    c.carry += Math.round(left * (enough ? 1.04 : 1.08));
    c.statement = null;
    if (enough) log(`💳 Kart borcunun kalanına %4 faiz işledi; ${money(c.carry)} gelecek aya devretti.`, undefined, "uyari");
    else {
      c.locked = true;
      s.reputation = Math.max(0, s.reputation - 3);
      log(`💳 Kart borcunu ödemedin! %8 faiz işledi, kart kilitlendi. İtibar -3`, undefined, "uyari");
    }
  }
}

// ---------- Vergi ----------
export const TAX_RATE = 0.08;
export const ACCOUNTANT_CUT = 0.3;
export const TAX_GRACE = 7;

export const hasAccountant = (s: GameState): boolean => s.staff.some((x) => x.role === "muhasebeci");

/** Bu ayki kâra göre beklenen vergi */
export function taxEstimate(s: GameState): number {
  return roundMoney(Math.max(0, s.tax.monthProfit) * TAX_RATE * (hasAccountant(s) ? 1 - ACCOUNTANT_CUT : 1), 100);
}

export function payTax(s: GameState): boolean {
  const d = s.tax.due;
  if (!d || s.money < d.amount) return false;
  s.money -= d.amount;
  s.tax.due = null;
  return true;
}

function taxDayEnd(s: GameState, log: LogFn): void {
  if (monthDay(s.day) === 1) {
    const amount = taxEstimate(s);
    s.tax.monthProfit = 0;
    if (amount > 0) {
      const old = s.tax.due?.amount ?? 0;
      s.tax.due = { amount: old + amount, base: old + amount, dueDay: s.day + 13 };
      log(`🧾 Geçen ayın vergisi: ${money(amount)}. Son ödeme ayın 14'ü.`, undefined, "olay");
    }
  }
  const d = s.tax.due;
  if (!d) return;
  if (s.day === d.dueDay && hasAccountant(s) && s.money >= d.amount) {
    const a = d.amount;
    payTax(s);
    book(s, "vergi", -a);
    log("🧾 Muhasebecin vergiyi son gününde ödedi.", -a, "gider");
    return;
  }
  if (s.day === d.dueDay - 2) log(`🧾 Verginin son gününe 2 gün kaldı: ${money(d.amount)}.`, undefined, "uyari");
  else if (s.day === d.dueDay) log(`🧾 Bugün verginin son günü: ${money(d.amount)}. Ofis ekranından öde.`, undefined, "uyari");
  else if (s.day > d.dueDay) {
    d.amount += Math.round(d.base * 0.01);
    if (s.day > d.dueDay + TAX_GRACE) {
      s.money -= d.amount;
      s.reputation = Math.max(0, s.reputation - 4);
      book(s, "vergi", -d.amount);
      log(`🧾 Vergi borcun gecikme zammıyla kasandan zorla çekildi. İtibar -4`, -d.amount, "uyari");
      s.tax.due = null;
    } else if (s.day === d.dueDay + 1) {
      log(`🧾 Vergini geciktirdin! Her gün %1 zam işliyor; ${TAX_GRACE} gün sonra kasadan çekilir.`, undefined, "uyari");
    }
  }
}

// ---------- Vadeli mevduat ----------
export const DEPOSIT_TERMS: Record<7 | 14 | 28, number> = { 7: 0.004, 14: 0.01, 28: 0.024 };
export const DEPOSIT_MIN = 100_000;
export const DEPOSIT_TOTAL = 20_000_000;
export const DEPOSIT_COUNT = 3;

export const depositTotal = (s: GameState): number => s.deposits.reduce((a, d) => a + d.amount, 0);

export function openDeposit(s: GameState, rawAmount: number, days: 7 | 14 | 28): boolean {
  const amount = Math.floor(rawAmount);
  const rate = DEPOSIT_TERMS[days];
  if (!rate || !(amount >= DEPOSIT_MIN) || s.money < amount) return false;
  if (s.deposits.length >= DEPOSIT_COUNT || depositTotal(s) + amount > DEPOSIT_TOTAL) return false;
  s.money -= amount;
  s.deposits.push({ id: uid("mvd"), amount, rate, startDay: s.day, endDay: s.day + days });
  return true;
}

// ---------- Taksi plakası ----------
export const TAXI_DEFS: Record<TaxiKind, { name: string; emoji: string; base: number; rent: number }> = {
  servis: { name: "Servis plakası", emoji: "🚐", base: 900_000, rent: 0.0055 },
  minibus: { name: "Minibüs hattı", emoji: "🚌", base: 2_500_000, rent: 0.006 },
  taksi: { name: "Taksi plakası", emoji: "🚕", base: 4_500_000, rent: 0.0065 },
};
export const TAXI_MAX = 5;
export const TAXI_SELL_FEE = 0.03;

export const taxiSalePrice = (value: number): number => roundMoney(value * (1 - TAXI_SELL_FEE), 100);
export const taxiRent = (kind: TaxiKind, value: number): number => roundMoney(value * TAXI_DEFS[kind].rent, 100);

function investDayEnd(s: GameState, log: LogFn, rnd: Rnd): void {
  for (const d of s.deposits.filter((x) => x.endDay <= s.day)) {
    const interest = Math.round(d.amount * d.rate);
    s.money += d.amount + interest;
    s.stats.exchangeProfit = (s.stats.exchangeProfit ?? 0) + interest;
    book(s, "yatirim", d.amount + interest);
    log(`🏦 Mevduatın vadesi doldu: ${money(interest)} faizle kasana döndü.`, d.amount + interest, "gelir");
  }
  s.deposits = s.deposits.filter((x) => x.endDay > s.day);

  if (s.day % 7 !== 1) return;
  let rent = 0;
  let missed = 0;
  for (const t of s.taxis) {
    if (rnd() < 0.06) missed++;
    else rent += taxiRent(t.kind, t.value);
  }
  if (rent > 0) {
    s.money += rent;
    s.stats.exchangeProfit = (s.stats.exchangeProfit ?? 0) + rent;
    book(s, "yatirim", rent);
    log("🚕 Taksi ve hat plakalarının haftalık kirası geldi.", rent, "gelir");
  }
  if (missed > 0) log(`🚕 ${missed} kiracı bu hafta plaka kirasını ödemedi.`, undefined, "uyari");
  for (const k of Object.keys(TAXI_DEFS) as TaxiKind[]) {
    const base = TAXI_DEFS[k].base;
    const v = s.taxiPrices[k] * (1 - 0.02 + rnd() * 0.044);
    s.taxiPrices[k] = roundMoney(Math.max(base * 0.6, Math.min(base * 2.5, v)), 1000);
  }
  for (const t of s.taxis) t.value = s.taxiPrices[t.kind];
}

/** Gün sonu: ay dönümü, ekstre, vergi, mevduat ve plaka kiraları */
export function financeDayEnd(s: GameState, log: LogFn, rnd: Rnd = Math.random): void {
  taxDayEnd(s, log);
  cardDayEnd(s, log);
  investDayEnd(s, log, rnd);
}

/** Yeni ay başladıysa dökümü devreder (gün sonunun en başında çağrılır) */
export function rollFinance(s: GameState): void {
  const m = monthOf(s.day);
  if (s.finance.month === m) return;
  const next = s.finance.month === m - 1;
  s.finance = {
    month: m,
    cur: {},
    prev: next ? s.finance.cur : {},
    kpi: { sold: 0, profit: 0 },
    kpiPrev: next ? s.finance.kpi : undefined,
  };
}
