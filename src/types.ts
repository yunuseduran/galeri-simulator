// ---- Temel oyun tipleri ----

export type PartKey =
  | "motor"
  | "sanziman"
  | "fren"
  | "suspansiyon"
  | "lastik"
  | "aku"
  | "klima";

export const PART_LABELS: Record<PartKey, string> = {
  motor: "Motor",
  sanziman: "Şanzıman",
  fren: "Frenler",
  suspansiyon: "Süspansiyon",
  lastik: "Lastikler",
  aku: "Akü",
  klima: "Klima",
};

export const PART_KEYS: PartKey[] = [
  "motor",
  "sanziman",
  "fren",
  "suspansiyon",
  "lastik",
  "aku",
  "klima",
];

export type Segment = "ekonomi" | "orta" | "ust" | "suv" | "ticari" | "klasik" | "luks";

export const SEGMENT_LABELS: Record<Segment, string> = {
  ekonomi: "Ekonomi",
  orta: "Orta Sınıf",
  ust: "Üst Sınıf",
  suv: "SUV",
  ticari: "Ticari",
  klasik: "Klasik",
  luks: "Lüks",
};

/** Kasa (nesil) kodu: model yılı aralığına göre aracın hangi kasa olduğunu belirler (ör. 2. nesil) */
export interface ChassisDef {
  code: string;
  minYear: number;
  maxYear: number;
}

/** Araç görselinin gövde tipi */
export type BodyType = "sedan" | "hatch" | "suv" | "van" | "classic" | "coupe" | "offroad";

export interface ModelDef {
  body: BodyType;
  /** Üst segment modellerde kasa kodları */
  chassis?: ChassisDef[];
  brand: string;
  model: string;
  segment: Segment;
  /** Sıfır km / temiz referans değeri (₺, 2026) */
  basePrice: number;
  minYear: number;
  maxYear: number;
  fuels: Fuel[];
  weight: number; // ilanlarda çıkma olasılığı ağırlığı
}

export type Fuel = "benzin" | "dizel" | "lpg" | "hibrit" | "elektrik";
export const FUEL_LABELS: Record<Fuel, string> = {
  benzin: "Benzin",
  dizel: "Dizel",
  lpg: "LPG",
  hibrit: "Hibrit",
  elektrik: "Elektrik",
};

export type Gear = "manuel" | "otomatik";

export interface Fault {
  id: string;
  part: PartKey;
  label: string; // ör. "Motor yağ yakıyor"
  /** Tamir maliyeti (₺) */
  repairCost: number;
  /** Aracın gerçek değerinden düşen miktar (₺) */
  valueHit: number;
  /** Test sürüşünde fark edilebilir mi? */
  drivable: boolean;
  /** Test sürüşü ipucu mesajı */
  driveHint: string;
}

export interface Cosmetics {
  seatCover: boolean; // koltuk kılıfı / döşeme yenileme
  rims: boolean; // jant
  multimedia: boolean; // multimedya sistemi
  tint: boolean; // cam filmi
  ceramic: boolean; // seramik kaplama
}

export const COSMETIC_LABELS: Record<keyof Cosmetics, string> = {
  seatCover: "Döşeme / Koltuk Kılıfı",
  rims: "Çelik Jant Seti",
  multimedia: "Multimedya Sistemi",
  tint: "Cam Filmi",
  ceramic: "Seramik Kaplama",
};

export interface Car {
  /** Kasa kodu (üst segment): ör. "G20", "W205", "G-Kasa" */
  chassis?: string;
  id: string;
  brand: string;
  model: string;
  segment: Segment;
  year: number;
  km: number;
  color: string;
  fuel: Fuel;
  gear: Gear;
  basePrice: number;
  /** Parça kondisyonları 0-100 */
  parts: Record<PartKey, number>;
  /** Boyalı / değişen parça sayıları */
  paintedPanels: number;
  changedPanels: number;
  tramer: number; // ₺ hasar kaydı
  /** Henüz keşfedilmemiş gizli arızalar */
  hiddenFaults: Fault[];
  /** Bilinen (keşfedilmiş) arızalar */
  knownFaults: Fault[];
  cosmetics: Cosmetics;
  cleanliness: number; // 0-100
  /** Takılı özel plaka */
  plate?: Plate;
}

/** Özel plaka (game/plates.ts) */
export interface Plate {
  id: string;
  city: number;
  letters: string;
  digits: string;
  value: number;
  /** Ödenen tutar */
  cost: number;
}

export interface PlateOffer {
  id: string;
  city: number;
  letters: string;
  digits: string;
  value: number;
  price: number;
  /** Değerinin altında */
  bargain: boolean;
}

/** Oto pazarı tezgâhına gelen alıcı */
export interface BazaarBuyer {
  id: string;
  name: string;
  emoji: string;
  carId: string;
  offer: number;
  /** Çıkabileceği en yüksek tutar */
  max: number;
  /** Biraz daha istenirse ne yapar (baştan belli) */
  mood: "artir" | "kal" | "git";
  asked: boolean;
}

export type SellerType = "sahibinden" | "galeriden";
export type SellerMood = "acil" | "normal" | "sabirli";

export interface Listing {
  id: string;
  car: Car;
  cityPlate: number;
  sellerName: string;
  sellerType: SellerType;
  sellerMood: SellerMood;
  askingPrice: number;
  /** Satıcının kabul edeceği gizli taban fiyat */
  minPrice: number;
  /** Satıcı tramer/arıza bilgisini dürüst beyan ediyor mu? */
  honest: boolean;
  /** İlanın kalkacağı gün */
  expiresDay: number;
  /** Oyuncu bu ilan için ekspertiz yaptırdı mı? */
  expertised: boolean;
  /** Oyuncu test sürüşü yaptı mı? */
  testDriven: boolean;
  /** Pazarlık kilitlendi mi (satıcı çekildi) */
  negotiationDead: boolean;
  /** Gizli hukuki sorun (haciz/rehin/sahte evrak). Hukuki sorgu ya da avukatla ortaya çıkar */
  legal?: LegalIssue;
  /** Hukuki sorgu yapıldı mı */
  legalChecked?: boolean;
  /** Aracını satmak için galeriye gelen satıcı (oyuncunun ilinde, kısa süre bekler) */
  walkIn?: boolean;
  /** Oto pazarında, yalnız bugün */
  bazaar?: boolean;
  /** İlana çıktığı gün */
  listedDay?: number;
  /** Fiyatı düştüyse ilk fiyatı ve kaç kez düştüğü */
  firstPrice?: number;
  drops?: number;
  /** Oyuncunun favorisi */
  fav?: boolean;
}

export type LegalIssue = "haciz" | "rehin" | "sahte";

/** Dava dosyası türü: sorunlu araç, ödenmeyen senet, müşterinin açtığı dava */
export type CaseKind = "arac" | "senet" | "musteri";
export type CaseStatus = "acik" | "kazanildi" | "kaybedildi" | "uzlasildi";
export type EvidenceResult = "iyi" | "bos" | "ters";

export interface LegalCase {
  id: string;
  kind: CaseKind;
  /** haciz/rehin/sahte (araç), gecikme (senet), haciz/rehin/sahte (müşteri) */
  sub: string;
  carId?: string;
  noteId?: string;
  customerName?: string;
  carLabel: string;
  templateId: string;
  /** Şablon değişkenleri (karşı taraf, kurum, tutar...) */
  vars: Record<string, string | number>;
  openingText: string;
  openedDay: number;
  hearingDay: number;
  postponed: boolean;
  evidence: Record<string, { result: EvidenceResult; text: string }>;
  /** Dosya gücü 0-100 */
  strength: number;
  /** Açılıştaki referans tutar: araçta uzlaşma bedeli, senette kalan alacak, müşteride baz ceza */
  baseAmount: number;
  status: CaseStatus;
  outcomeText?: string;
  closedDay?: number;
}

export const LEGAL_LABELS: Record<LegalIssue, string> = {
  haciz: "Araç üzerinde haciz var",
  rehin: "Banka rehni / kredi borcu var",
  sahte: "Ruhsat/evrak şüpheli",
};

/** Borsa / kripto / döviz portföyü */
export type MarketRegime = "boga" | "yatay" | "ayi";
export type Reliability = "kesin" | "guclu" | "soylenti";

/** Borsa haberi / söylentisi: ertesi gün sonuçlanır */
export interface MarketNews {
  id: string;
  day: number;
  resolveDay: number;
  assetKey?: string;
  sector?: string;
  kind: string;
  text: string;
  reliability: Reliability;
  direction: 1 | -1;
  /** Gerçekleşirse oransal sıçrama (0.03-0.25) */
  magnitude: number;
  resolved?: boolean;
  cameTrue?: boolean;
}

export interface ExchangeState {
  /** Orta fiyatlar */
  prices: Record<string, number>;
  /** Son 30 günün fiyatları (grafik için) */
  history: Record<string, number[]>;
  holdings: Record<string, { qty: number; cost: number }>;
  regime: MarketRegime;
  regimeUntilDay: number;
  news: MarketNews[];
  /** Dünkü araba piyasası sinyali (otomotiv haberini tetiklemek için) */
  lastCarMarket?: number;
  /** Bugün varlık başına işlem hacmi (₺); kayma birikimli hesaplanır */
  dayVolume?: Record<string, number>;
  /** Çöken varlığın yeniden yapılanacağı gün */
  relistDay?: Record<string, number>;
}

/** Yurt dışı alıcıdan gelen ihracat talebi */
export interface ExportOffer {
  id: string;
  country: string;
  flag: string;
  segment: Segment;
  minYear: number;
  maxKm: number;
  /** Piyasa değerine göre çarpan (1.15 = %15 prim) */
  premium: number;
  expiresDay: number;
}

/** Taksitli satış (senet) */
export interface Senet {
  id: string;
  buyerName: string;
  carLabel: string;
  /** Senet toplamı (anapara + vade farkı), peşinat hariç */
  total: number;
  remaining: number;
  installment: number;
  count: number;
  paidCount: number;
  intervalDays: number;
  nextDueDay: number;
  /** Anaparanın toplama oranı (kâr hesabı için) */
  principalRatio: number;
  /** Müşteri başına temerrüt eğilimi 0-1 */
  risk: number;
  missed: number;
  status: "aktif" | "gecikmis" | "tamam" | "zarar";
  takenDay: number;
}

export type CustomerStyle = "normal" | "siki" | "acele" | "titiz";

export const CUSTOMER_STYLE_LABELS: Record<CustomerStyle, string> = {
  normal: "Kararsız",
  siki: "Sıkı pazarlıkçı",
  acele: "Acelesi var",
  titiz: "Titiz",
};

export interface Customer {
  id: string;
  name: string;
  emoji: string;
  carId: string; // ilgilendiği envanter aracı
  style: CustomerStyle;
  /** Gizli: ödeyeceği en yüksek tutar */
  maxPay: number;
  /** Pazarlıkta kalan sabır turu */
  patience: number;
  /** Açılış teklifi */
  openingOffer: number;
  /** Müşterinin ayrılacağı gün */
  leavesDay: number;
  /** Pazarlık geçmişi (UI için) */
  lastOffer: number | null;
  gone: boolean;
}

export interface OwnedCar {
  car: Car;
  boughtPrice: number;
  boughtDay: number;
  totalSpent: number; // alış + tamir + masraflar
  askingPrice: number; // vitrindeki satış fiyatı
  /** İlanda mı: müşteri yalnız ilandaki araca gelir, danışman yalnız ilandakini satar */
  listed?: boolean;
  /** Profesyonel fotoğraf çekildi */
  photo?: boolean;
  /** İlan bu güne kadar öne çıkarılmış */
  boostUntil?: number;
  inTransitUntilDay?: number; // nakliye ile geliyorsa
  /** Çözülmemiş hukuki sorun ve icra tebligatının son günü */
  legal?: LegalIssue;
  legalDeadline?: number;
  /** Kiraya verildiyse */
  rental?: { untilDay: number; dailyRate: number; renter: string };
}

/** Araç şu an satılabilir/işlenebilir durumda mı (nakliyede ya da kirada değil) */
export function isAvailable(o: OwnedCar, day: number): boolean {
  if (o.inTransitUntilDay && o.inTransitUntilDay > day) return false;
  if (o.rental && o.rental.untilDay > day) return false;
  return true;
}

export type JobType = "repair" | "clean" | "cosmetic";

export interface WorkshopJob {
  id: string;
  carId: string;
  type: JobType;
  partKey?: PartKey;
  cosmeticKey?: keyof Cosmetics;
  faultId?: string;
  label: string;
  cost: number;
  daysLeft: number;
}

export interface MarketModifier {
  segment: Segment;
  factor: number; // 1.1 = %10 yukarı
  untilDay: number;
  label: string;
}

export interface LogEntry {
  day: number;
  text: string;
  amount?: number; // +gelir, -gider
  kind: "info" | "gelir" | "gider" | "olay" | "uyari";
}

export type Difficulty = "kolay" | "normal" | "zor";

export interface Loan {
  id: string;
  name: string;
  principal: number;
  totalDebt: number; // anapara + faiz
  remaining: number;
  dailyPayment: number;
  takenDay: number;
}

export type StaffRole = "usta" | "danisman" | "detayci" | "avukat" | "muhasebeci";

export interface Staff {
  id: string;
  name: string;
  role: StaffRole;
  weeklySalary: number;
  hiredDay: number;
}

export const STAFF_DEFS: Record<
  StaffRole,
  { label: string; emoji: string; weeklySalary: number; desc: string }
> = {
  usta: {
    label: "Usta (Tamirci)",
    emoji: "👨‍🔧",
    weeklySalary: 30000,
    desc: "Atölye işleri %15 daha ucuz ve 1 gün daha hızlı biter (en az 1 gün).",
  },
  danisman: {
    label: "Satış Danışmanı",
    emoji: "👨‍💼",
    weeklySalary: 25000,
    desc: "Galeriye daha fazla ve biraz daha cömert müşteri gelir; ilandaki makul fiyatlı araçları kendisi ilan fiyatından satar (%2 prim).",
  },
  detayci: {
    label: "Detaycı (Temizlikçi)",
    emoji: "🧽",
    weeklySalary: 15000,
    desc: "Vitrindeki araçlar tozlanmaz; temizlikleri her gün biraz artar.",
  },
  avukat: {
    label: "Avukat (Kadrolu)",
    emoji: "⚖️",
    weeklySalary: 35000,
    desc: "Hukuki sorgu ve dava ücretleri yarıya iner, davalar daha çok kazanılır, senet tahsilatı ve kira hasarında koruma sağlar.",
  },
  muhasebeci: {
    label: "Muhasebeci",
    emoji: "🧮",
    weeklySalary: 18000,
    desc: "Aylık vergini %30 azaltır ve son günde kasada para varsa kendisi öder.",
  },
};

export interface Auction {
  day: number;
  cityPlate: number;
  cars: Car[];
  startPrices: number[];
  /** sonuçlanan (alınan ya da kaçırılan) araç id'leri */
  resolved: string[];
}

/** Lig'deki rakip AI galeriler */
export interface Rival {
  id: string;
  name: string;
  emoji: string;
  cityPlate: number;
  /** Satış becerisi 0.6 - 1.5 (günlük kâr çarpanı) */
  skill: number;
  /** Toplam kâr (oyuncunun stats.totalProfit karşılığı) */
  wealth: number;
  carsSold: number;
  reputation: number;
  /** Dünkü kâr/zarar (lig tablosunda trend için) */
  lastDelta: number;
}

export type FinanceCat = "satis" | "alim" | "masraf" | "dukkan" | "yatirim" | "sabit" | "kredi" | "vergi" | "diger";

export interface BusinessCard {
  limit: number;
  /** Küçük masraflar kartla ödensin mi */
  on: boolean;
  /** Bu dönem harcanan */
  spent: number;
  /** Geçen dönemden faiziyle devreden */
  carry: number;
  /** fresh: ekstrenin yeni harcama kısmı (puan buna verilir) */
  statement: { amount: number; paid: number; dueDay: number; fresh: number } | null;
  locked: boolean;
}

export interface Deposit {
  id: string;
  amount: number;
  rate: number;
  startDay: number;
  endDay: number;
}

export type TaxiKind = "servis" | "minibus" | "taksi";

export interface Taxi {
  id: string;
  kind: TaxiKind;
  boughtPrice: number;
  value: number;
}

export interface EstateOffer {
  id: string;
  kind: "daire" | "dukkan" | "arsa";
  city: number;
  value: number;
  price: number;
  /** Arsada çıkacak daire sayısı */
  flats?: number;
}

export interface ContractorOffer {
  id: string;
  name: string;
  /** Sana kalan daire oranı */
  share: number;
  weeks: number;
  /** Güvenilirlik */
  stars: 1 | 2 | 3;
}

export interface Build {
  mode: "muteahhit" | "kendi";
  /** Daire değeri çarpanı */
  quality: number;
  // müteahhit
  name?: string;
  share?: number;
  planDay?: number;
  doneDay?: number;
  /** İşi yarım bırakacağı gün (oyuncu görmez) */
  quitDay?: number;
  // kendi inşaatın
  stage?: number;
  endDay?: number;
  presold?: number;
}

export interface Property {
  id: string;
  kind: "daire" | "dukkan" | "arsa" | "insaat" | "apartman" | "luks";
  /** Prestij varlığının anahtarı */
  key?: string;
  city: number;
  /** Güncel değer (sunucudaki servet hesabı bunu sayar) */
  value: number;
  /** Bugüne kadarki maliyet */
  boughtPrice: number;
  /** Arsada çıkacak, apartmanda kalan daire sayısı */
  flats?: number;
  flatValue?: number;
  rentedFlats?: number;
  contractors?: { month: number; items: ContractorOffer[] };
  build?: Build;
}

export interface GameState {
  version: number;
  started: boolean;
  playerName: string;
  galleryName: string;
  homeCity: number; // plaka
  currentCity: number;
  difficulty: Difficulty;
  day: number;
  hour: number; // 8-24
  money: number;
  reputation: number; // 0-100
  gallerySlots: number;
  inventory: OwnedCar[];
  listings: Listing[];
  customers: Customer[];
  jobs: WorkshopJob[];
  marketModifiers: MarketModifier[];
  loans: Loan[];
  staff: Staff[];
  auction: Auction | null;
  rivals: Rival[];
  /** Tesis/dükkan seviyeleri (0 = henüz yok). Anahtarlar: game/facilities.ts */
  facilities: Record<string, number>;
  /** Taksitli satışlardan doğan senetler */
  notes: Senet[];
  /** Dava dosyaları (açık ve kapanmış) */
  cases: LegalCase[];
  /** Kadrolu avukatın kazandığı dosya sayısı (deneyim) */
  lawyerXp: number;
  exchange: ExchangeState;
  exports: ExportOffer[];
  /** Plaka defteri ve noterin haftalık plakaları */
  plates: Plate[];
  plateOffers: { week: number; items: PlateOffer[] } | null;
  /** Bugünkü oto pazarı tezgâhı */
  bazaar: { day: number; buyers: BazaarBuyer[]; sold: number; income: number } | null;
  lastBazaarWeek: number;
  /** Ticari kart (yoksa null) */
  card: BusinessCard | null;
  /** Bu ayın araç kârı ve ödenecek vergi */
  tax: { monthProfit: number; due: { amount: number; base: number; dueDay: number } | null };
  /** Aylık gelir-gider dökümü */
  finance: {
    month: number;
    cur: Partial<Record<FinanceCat, number>>;
    prev: Partial<Record<FinanceCat, number>>;
    /** Şirket karnesi: satılan araç ve araç kârı */
    kpi?: { sold: number; profit: number };
    kpiPrev?: { sold: number; profit: number };
  };
  properties: Property[];
  estateOffers: { month: number; items: EstateOffer[] } | null;
  /** Şube açılan iller */
  branches: number[];
  expo: { round: number; medal: "altin" | "gumus" | "bronz" | null; score: number; fameUntil: number };
  deposits: Deposit[];
  taxis: Taxi[];
  /** Taksi/hat plakalarının piyasa fiyatı */
  taxiPrices: Record<TaxiKind, number>;
  log: LogEntry[];
  stats: {
    carsBought: number;
    carsSold: number;
    totalProfit: number;
    /** Borsa kârı (lige ve rozete sayılmaz) */
    exchangeProfit: number;
    bestFlip: number;
    auctionsWon: number;
    repairsDone: number;
    kmTraveled: number;
    citiesVisited: number[];
  };
  /** Kariyer: mevcut seviye içindeki XP */
  xp: number;
  level: number;
  /** Başarım id -> tamamlanan kademe sayısı */
  achievements: Record<string, number>;
  rngSeed: number;
}
