// Dava dosyası metinleri. Değişkenler {karsi}, {kurum}, {arac}, {tutar}, {borclu}, {musteri}, {avukat}
// dosya açılırken doldurulur. Yeni senaryo eklemek için ilgili diziye bir kayıt eklemek yeterli.

import type { CaseKind, EvidenceResult } from "../types";

export interface CaseTemplate {
  id: string;
  /** Yalnız bu alt türlerde kullanılır (boşsa hepsi) */
  subs?: string[];
  text: string;
}

export const CASE_TEMPLATES: Record<CaseKind, CaseTemplate[]> = {
  arac: [
    {
      id: "haciz-vergi",
      subs: ["haciz"],
      text: "{arac} için {kurum} adına haciz tebligatı geldi. Eski sahibi {karsi:in} ödenmemiş vergi borcu araca işlenmiş. Sen aracı iyi niyetle aldığını ispatlamalısın.",
    },
    {
      id: "haciz-icra",
      subs: ["haciz"],
      text: "{karsi} adına açılmış bir icra dosyası yüzünden {arac} üzerine haciz konmuş. Alacaklı avukatı aracın kendilerine teslimini istiyor.",
    },
    {
      id: "rehin-banka",
      subs: ["rehin"],
      text: "{kurum}, {arac} üzerinde kredi rehni olduğunu bildirdi. Eski sahibi {karsi} taksitleri ödememiş; banka aracı geri almak istiyor.",
    },
    {
      id: "rehin-gizli",
      subs: ["rehin"],
      text: "Satıcı {karsi}, {arac} için kredinin bittiğini söylemişti. {kurum} ise rehnin hâlâ sürdüğünü ve {tutar} borç kaldığını yazdı.",
    },
    {
      id: "sahte-ruhsat",
      subs: ["sahte"],
      text: "{kurum} bildirdi: {arac} ruhsatındaki şasi numarası kayıtlarla uyuşmuyor. Satıcı {karsi:e} ulaşmak zor.",
    },
    {
      id: "sahte-vekalet",
      subs: ["sahte"],
      text: "{arac} sahte bir vekâletnameyle satılmış olabilir. Gerçek sahip olduğunu söyleyen {karsi}, {kurum} nezdinde şikâyette bulundu.",
    },
  ],
  senet: [
    {
      id: "senet-issiz",
      text: "{borclu}, {arac} için verdiği senedin taksitlerini ödemiyor. Telefonlara çıkmıyor; komşuları işini kaybettiğini söylüyor. Kalan alacak {tutar}.",
    },
    {
      id: "senet-itiraz",
      text: "{borclu}, aldığı {arac} için kusurlu olduğunu iddia ederek taksit ödemeyi kesti ve senede itiraz edeceğini söyledi. Kalan alacak {tutar}.",
    },
    {
      id: "senet-kacak",
      text: "{borclu} adresinden taşınmış, {arac} ise başka bir şehirde görülmüş. Kalan {tutar} alacağını almak için dosya açtın.",
    },
  ],
  musteri: [
    {
      id: "musteri-haciz",
      text: "{musteri}, senden aldığı {arac} üzerine haciz geldiğini öğrenip dava açtı. Satışta bunu bildiğini iddia ediyor ve {tutar} tazminat istiyor.",
    },
    {
      id: "musteri-gizleme",
      text: "{musteri:in} avukatı, {arac} üzerindeki hukuki sorunu bilerek gizlediğini ileri sürüyor. İstenen tazminat {tutar}.",
    },
    {
      id: "musteri-basin",
      text: "{musteri}, {arac} yüzünden yaşadıklarını sosyal medyada anlattı ve dava açtı. Tazminat talebi {tutar}; itibarın da tehlikede.",
    },
  ],
};

/** Delil sonuç metinleri (delil kimliğine göre) */
export const EVIDENCE_TEXTS: Record<string, Record<EvidenceResult, string[]>> = {
  eski_sahip: {
    iyi: ["{karsi} telefonu açtı ve satış sırasında borçtan bahsetmediğini yazılı olarak kabul etti.", "{karsi}, borcun kendisine ait olduğunu doğrulayan bir e-posta gönderdi."],
    bos: ["{karsi:e} ulaşılamadı; numara kullanılmıyor.", "{karsi} konuşmayı kabul etti ama işe yarar bir şey söylemedi."],
    ters: ["{karsi}, aracı sana borcuyla birlikte sattığını ve senin bildiğini iddia etti.", "{karsi} öfkelendi ve karşı tarafa tanık olacağını söyledi."],
  },
  noter: {
    iyi: ["Noter kaydı, satış tarihinin haciz tarihinden önce olduğunu gösteriyor.", "Noter satış sözleşmesinde 'araç borçsuzdur' beyanı çıktı."],
    bos: ["Noter kaydı düzgün ama haciz konusunda bir şey söylemiyor."],
    ters: ["Noter kaydında satış tarihi haciz tarihinden sonra görünüyor."],
  },
  bilirkisi: {
    iyi: ["Bilirkişi raporu senin iyi niyetli alıcı olduğunu açıkça yazdı.", "Bilirkişi, belgelerdeki tutarsızlığın satıcıdan kaynaklandığını tespit etti."],
    bos: ["Bilirkişi raporu tarafsız kaldı; iki tarafa da üstünlük vermiyor."],
    ters: ["Bilirkişi, gerekli kontrolleri yapmadığını rapora yazdı."],
  },
  kurum: {
    iyi: ["{kurum} tarafından gönderilen yazı, borcun önceki sahibe ait olduğunu açıkça belirtiyor.", "{kurum}, kaydın hatalı işlendiğini kabul etti."],
    bos: ["{kurum} yazıya henüz cevap vermedi; dosyaya bir şey eklemedi."],
    ters: ["{kurum} tarafından gönderilen yazı, sorunun satıştan önce kayıtlarda göründüğünü gösteriyor."],
  },
  ihtar: {
    iyi: ["İhtarname işe yaradı: {borclu} gecikmiş taksiti yatırdı ve ödeme planı istedi.", "{borclu} ihtarnameyi alınca aradı ve bir taksiti hemen ödedi."],
    bos: ["İhtarname tebliğ edildi ama {borclu:den} ses çıkmadı."],
    ters: ["{borclu} ihtarnameye öfkelendi ve senede itiraz edeceğini bildirdi."],
  },
  adres: {
    iyi: ["{borclu:in} yeni adresi ve çalıştığı yer bulundu.", "{borclu:in} üzerine kayıtlı bir taşınmaz çıktı."],
    bos: ["Adres araştırması sonuçsuz kaldı."],
    ters: ["{borclu:in} üzerine hiçbir mal kayıtlı değil; tahsil zor görünüyor."],
  },
  maas: {
    iyi: ["{borclu:in} düzenli maaşı tespit edildi; maaş haczi mümkün.", "İşyeri sorgusu, {borclu:in} yüksek maaşla çalıştığını gösterdi."],
    bos: ["{borclu} kayıtlı bir işte çalışmıyor görünüyor."],
    ters: ["{borclu:in} maaşında başka hacizler sırada; senin payın küçük."],
  },
  kefil: {
    iyi: ["Kefil, borcu ödemeye hazır olduğunu söyledi.", "Kefil, {borclu:i} ikna edeceğine söz verdi ve bir ödeme yaptı."],
    bos: ["Kefile ulaşıldı ama ödeme gücü olmadığını söyledi."],
    ters: ["Kefil, imzanın kendisine ait olmadığını iddia etti."],
  },
  sozlesme: {
    iyi: ["Satış sözleşmesinde 'alıcı aracın hukuki durumunu kontrol etmiştir' maddesi bulundu.", "Sözleşmede {musteri:in} aracı olduğu gibi kabul ettiği yazıyor."],
    bos: ["Sözleşme standart; konuyla ilgili bir madde yok."],
    ters: ["Sözleşmede 'araç her türlü borçtan arîdir' yazdığın ortaya çıktı."],
  },
  ekspertiz: {
    iyi: ["Satıştaki ekspertiz raporu, hukuki sorgunun müşteriye önerildiğini gösteriyor."],
    bos: ["Ekspertiz raporu yalnız teknik durumu anlatıyor."],
    ters: ["Ekspertiz raporunda 'kayıtlar temiz' notu düşülmüş; aleyhine."],
  },
  tanik: {
    iyi: ["Satışta bulunan çalışanın, {musteri:e} sorunun anlatıldığını doğruladı.", "Komşu galerici, {musteri:in} aracı acele ettiği için kontrol etmediğini anlattı."],
    bos: ["Tanık o gün ayrıntıları hatırlamıyor."],
    ters: ["Tanık, sorunun hiç konuşulmadığını söyledi."],
  },
};

export const JUDGE_OPENINGS = [
  "Hâkim dosyayı inceledi: \"Tarafları dinleyelim.\"",
  "Hâkim gözlüğünü düzeltti: \"Delilleriniz nelerdir?\"",
  "Duruşma salonu kalabalık. Hâkim: \"Kısa tutalım, dinliyorum.\"",
];

export const LAWYER_NAMES = ["Av. Selin Aydın", "Av. Murat Kılıç", "Av. Elif Şahin", "Av. Burak Öztürk", "Av. Zeynep Arslan"];
export const PEOPLE = ["Kemal Yıldız", "Hasan Çelik", "Fatma Koç", "Mehmet Kurt", "Serkan Aksoy", "Derya Polat", "Orhan Şen", "Gül Erdem"];
export const BANKS = ["Anadolu Bank", "Marmara Katılım", "Ege Kredi Bankası", "Boğaziçi Finans"];

const BACK = "aıou";
const VOWELS = "aeıioöuü";
const HARD = "fstkçşhp";

/** Özel isme kesme işaretiyle ünlü uyumlu hâl eki: in (ilgi), e (yönelme), den (ayrılma), i (belirtme) */
export function ek(word: string, kind: "in" | "e" | "den" | "i"): string {
  const w = word.trim().toLocaleLowerCase("tr");
  const last = w[w.length - 1] ?? "a";
  const lastVowel = [...w].reverse().find((ch) => VOWELS.includes(ch)) ?? "a";
  const endsVowel = VOWELS.includes(last);
  const a2 = BACK.includes(lastVowel) ? "a" : "e";
  const i4 = "aı".includes(lastVowel) ? "ı" : "ei".includes(lastVowel) ? "i" : "ou".includes(lastVowel) ? "u" : "ü";
  let suf: string;
  if (kind === "in") suf = (endsVowel ? "n" : "") + i4 + "n";
  else if (kind === "e") suf = (endsVowel ? "y" : "") + a2;
  else if (kind === "i") suf = (endsVowel ? "y" : "") + i4;
  else suf = (HARD.includes(last) ? "t" : "d") + a2 + "n";
  return `${word}'${suf}`;
}

/** {ad} değişkeni doldurur; {ad:in} gibi yazımda adın sonuna uygun hâl ekini getirir */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{([a-z_]+)(?::(in|e|den|i))?\}/gi, (m, k: string, kind?: "in" | "e" | "den" | "i") => {
    if (vars[k] === undefined) return m;
    return kind ? ek(String(vars[k]), kind) : String(vars[k]);
  });
}
