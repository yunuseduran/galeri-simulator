import type { ModelDef } from "../types";

// Marka ve modeller uydurmadır; gerçek üreticilerle ilgisi yoktur.
// Ad değişirse eski kayıtlar için src/data/oldCarNames.ts'e satır eklenir.
// basePrice: temiz, sıfıra yakın referans değeri (₺, 2026 yaklaşık)
export const MODELS: ModelDef[] = [
  // Ekonomi
  { brand: "Tosun", model: "Atmaca 1.6", body: "classic", segment: "klasik", basePrice: 420000, minYear: 1990, maxYear: 2002, fuels: ["benzin", "lpg"], weight: 5 },
  { brand: "Tosun", model: "Kerkenez SL", body: "classic", segment: "klasik", basePrice: 480000, minYear: 1990, maxYear: 2001, fuels: ["benzin", "lpg"], weight: 4 },
  { brand: "Rüzgar", model: "Yayla", body: "classic", segment: "klasik", basePrice: 390000, minYear: 1991, maxYear: 2000, fuels: ["benzin", "lpg"], weight: 4 },
  { brand: "Fidan", model: "Körfez 1.4", body: "sedan", segment: "ekonomi", basePrice: 1150000, minYear: 2016, maxYear: 2026, fuels: ["benzin", "lpg", "dizel"], weight: 10 },
  { brand: "Rüzgar", model: "Lale 1.0", body: "hatch", segment: "ekonomi", basePrice: 1250000, minYear: 2013, maxYear: 2026, fuels: ["benzin", "lpg"], weight: 9 },
  { brand: "Rüzgar", model: "Defne 1.5", body: "sedan", segment: "ekonomi", basePrice: 850000, minYear: 2009, maxYear: 2021, fuels: ["dizel", "benzin"], weight: 7 },
  { brand: "Hanmar", model: "H2 1.4", body: "hatch", segment: "ekonomi", basePrice: 1200000, minYear: 2012, maxYear: 2026, fuels: ["benzin"], weight: 7 },
  { brand: "Orbis", model: "Koru 1.2", body: "hatch", segment: "ekonomi", basePrice: 1180000, minYear: 2010, maxYear: 2026, fuels: ["benzin"], weight: 6 },
  { brand: "Karpat", model: "Patika Plus", body: "hatch", segment: "ekonomi", basePrice: 1100000, minYear: 2013, maxYear: 2026, fuels: ["benzin", "lpg"], weight: 6 },
  { brand: "Pelion", model: "P2 1.2", body: "hatch", segment: "ekonomi", basePrice: 1350000, minYear: 2013, maxYear: 2026, fuels: ["benzin"], weight: 5 },
  // Orta
  { brand: "Tomoko", model: "Kiraz 1.6", body: "sedan", segment: "orta", basePrice: 1750000, minYear: 2005, maxYear: 2026, fuels: ["benzin", "lpg", "hibrit"], weight: 9 },
  { brand: "Hoshino", model: "Kent 1.6", body: "sedan", segment: "orta", basePrice: 1850000, minYear: 2006, maxYear: 2026, fuels: ["benzin", "lpg"], weight: 8 },
  { brand: "Rüzgar", model: "Meltem 1.3", body: "hatch", segment: "orta", basePrice: 1550000, minYear: 2010, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 8 },
  { brand: "Vardar", model: "Liman 1.4", body: "hatch", segment: "orta", basePrice: 1900000, minYear: 2008, maxYear: 2026, fuels: ["benzin"], weight: 7 },
  { brand: "Bronson", model: "Odak 1.5", body: "hatch", segment: "orta", basePrice: 1500000, minYear: 2008, maxYear: 2025, fuels: ["benzin", "dizel"], weight: 7 },
  { brand: "Orbis", model: "Yıldız 1.4", body: "hatch", segment: "orta", basePrice: 1450000, minYear: 2008, maxYear: 2025, fuels: ["benzin"], weight: 6 },
  { brand: "Slavko", model: "Oktav 1.5", body: "sedan", segment: "orta", basePrice: 1800000, minYear: 2010, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 6 },
  { brand: "Fidan", model: "Körfez Cross 1.5", body: "suv", segment: "orta", basePrice: 1500000, minYear: 2021, maxYear: 2026, fuels: ["hibrit"], weight: 5 },
  { brand: "Bozok", model: "E1 Uzun Menzil", body: "suv", segment: "suv", basePrice: 2300000, minYear: 2023, maxYear: 2026, fuels: ["elektrik"], weight: 4 },
  // Üst
  { brand: "Vardar", model: "Başkent 1.5", body: "sedan", segment: "ust", basePrice: 2600000, minYear: 2010, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 6,
    chassis: [{ code: "1. nesil", minYear: 2010, maxYear: 2014 }, { code: "2. nesil", minYear: 2015, maxYear: 2023 }, { code: "3. nesil", minYear: 2024, maxYear: 2026 }] },
  { brand: "Bavera", model: "B3 2.0", body: "sedan", segment: "ust", basePrice: 3400000, minYear: 2005, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 5,
    chassis: [{ code: "1. nesil", minYear: 2005, maxYear: 2011 }, { code: "2. nesil", minYear: 2012, maxYear: 2018 }, { code: "3. nesil", minYear: 2019, maxYear: 2026 }] },
  { brand: "Bavera", model: "B5 2.0", body: "sedan", segment: "ust", basePrice: 4600000, minYear: 2004, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 4,
    chassis: [{ code: "1. nesil", minYear: 2004, maxYear: 2010 }, { code: "2. nesil", minYear: 2011, maxYear: 2016 }, { code: "3. nesil", minYear: 2017, maxYear: 2023 }, { code: "4. nesil", minYear: 2024, maxYear: 2026 }] },
  { brand: "Sternberg", model: "S2 Sport", body: "sedan", segment: "ust", basePrice: 3700000, minYear: 2008, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 5,
    chassis: [{ code: "1. nesil", minYear: 2008, maxYear: 2014 }, { code: "2. nesil", minYear: 2015, maxYear: 2021 }, { code: "3. nesil", minYear: 2022, maxYear: 2026 }] },
  { brand: "Sternberg", model: "S4 2.0", body: "sedan", segment: "ust", basePrice: 4900000, minYear: 2009, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 4,
    chassis: [{ code: "1. nesil", minYear: 2009, maxYear: 2016 }, { code: "2. nesil", minYear: 2017, maxYear: 2023 }, { code: "3. nesil", minYear: 2024, maxYear: 2026 }] },
  { brand: "Sternberg", model: "Arazi 6.3", body: "offroad", segment: "ust", basePrice: 14500000, minYear: 2013, maxYear: 2026, fuels: ["benzin"], weight: 1,
    chassis: [{ code: "1. nesil", minYear: 2013, maxYear: 2018 }, { code: "2. nesil", minYear: 2019, maxYear: 2026 }] },
  { brand: "Auron", model: "N4 2.0", body: "sedan", segment: "ust", basePrice: 3500000, minYear: 2008, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 4,
    chassis: [{ code: "1. nesil", minYear: 2008, maxYear: 2015 }, { code: "2. nesil", minYear: 2016, maxYear: 2026 }] },
  { brand: "Nordvik", model: "Fiyort 2.0", body: "sedan", segment: "ust", basePrice: 2900000, minYear: 2012, maxYear: 2026, fuels: ["benzin"], weight: 3,
    chassis: [{ code: "1. nesil", minYear: 2012, maxYear: 2018 }, { code: "2. nesil", minYear: 2019, maxYear: 2026 }] },
  // Lüks: yalnızca kasası 10 milyon ₺'yi aşan oyunculara çıkar (generateLuxuryCar); fiyatlar hep 10 mn ₺ üstü
  { brand: "Zuffen", model: "Z1 Sport", body: "coupe", segment: "luks", basePrice: 19000000, minYear: 2016, maxYear: 2026, fuels: ["benzin"], weight: 5,
    chassis: [{ code: "1. nesil", minYear: 2016, maxYear: 2019 }, { code: "2. nesil", minYear: 2020, maxYear: 2026 }] },
  { brand: "Highmoor", model: "Signature", body: "suv", segment: "luks", basePrice: 17000000, minYear: 2016, maxYear: 2026, fuels: ["dizel", "benzin"], weight: 5,
    chassis: [{ code: "1. nesil", minYear: 2016, maxYear: 2021 }, { code: "2. nesil", minYear: 2022, maxYear: 2026 }] },
  { brand: "Sternberg Royal", model: "R8 Uzun", body: "sedan", segment: "luks", basePrice: 31000000, minYear: 2016, maxYear: 2026, fuels: ["benzin"], weight: 3,
    chassis: [{ code: "1. nesil", minYear: 2016, maxYear: 2020 }, { code: "2. nesil", minYear: 2021, maxYear: 2026 }] },
  { brand: "Bexley", model: "Grand Tur", body: "coupe", segment: "luks", basePrice: 34000000, minYear: 2016, maxYear: 2026, fuels: ["benzin"], weight: 3 },
  { brand: "Tauriano", model: "Bufalo", body: "suv", segment: "luks", basePrice: 30000000, minYear: 2019, maxYear: 2026, fuels: ["benzin"], weight: 2 },
  { brand: "Fiorenti", model: "Portovenere", body: "coupe", segment: "luks", basePrice: 42000000, minYear: 2021, maxYear: 2026, fuels: ["benzin"], weight: 1 },
  { brand: "Royston", model: "Majestik", body: "sedan", segment: "luks", basePrice: 58000000, minYear: 2016, maxYear: 2026, fuels: ["benzin"], weight: 1 },
  { brand: "Slavko", model: "Saray 1.5", body: "sedan", segment: "ust", basePrice: 2500000, minYear: 2012, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 4,
    chassis: [{ code: "1. nesil", minYear: 2012, maxYear: 2015 }, { code: "2. nesil", minYear: 2016, maxYear: 2026 }] },
  // SUV
  { brand: "Nariko", model: "Göçebe 1.3", body: "suv", segment: "suv", basePrice: 1950000, minYear: 2010, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 7 },
  { brand: "Karpat", model: "Toprak 1.3", body: "suv", segment: "suv", basePrice: 1450000, minYear: 2012, maxYear: 2026, fuels: ["benzin", "dizel", "lpg"], weight: 7 },
  { brand: "Hanmar", model: "Bozkır 1.6", body: "suv", segment: "suv", basePrice: 2400000, minYear: 2015, maxYear: 2026, fuels: ["benzin", "hibrit"], weight: 5 },
  { brand: "Sorabi", model: "Atlet 1.6", body: "suv", segment: "suv", basePrice: 2300000, minYear: 2014, maxYear: 2026, fuels: ["dizel", "benzin"], weight: 5 },
  { brand: "Pelion", model: "P3 Cross", body: "suv", segment: "suv", basePrice: 2350000, minYear: 2016, maxYear: 2026, fuels: ["benzin", "dizel"], weight: 5 },
  // Ticari
  { brand: "Fidan", model: "Yükçü 1.6", body: "van", segment: "ticari", basePrice: 1150000, minYear: 2008, maxYear: 2025, fuels: ["dizel"], weight: 6 },
  { brand: "Bronson", model: "Nakil Plus", body: "van", segment: "ticari", basePrice: 1900000, minYear: 2013, maxYear: 2026, fuels: ["dizel"], weight: 4 },
  { brand: "Vardar", model: "Taşıt 2.0", body: "van", segment: "ticari", basePrice: 2200000, minYear: 2010, maxYear: 2026, fuels: ["dizel"], weight: 4 },
  { brand: "Rüzgar", model: "Kervan", body: "van", segment: "ticari", basePrice: 950000, minYear: 2008, maxYear: 2021, fuels: ["dizel"], weight: 4 },
];

export const COLORS = [
  "Beyaz",
  "Siyah",
  "Gri",
  "Gümüş",
  "Kırmızı",
  "Lacivert",
  "Mavi",
  "Bordo",
  "Yeşil",
  "Kahverengi",
];
