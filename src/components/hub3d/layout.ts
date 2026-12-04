import type * as THREE from "three";
import type { FacilityKey } from "../../game/facilities";

export type PanelKey =
  | "galeri"
  | "pazar"
  | "tesis"
  | "atolye"
  | "musteri"
  | "ofis"
  | "avukat"
  | "borsa"
  | "ihracat"
  | "lig"
  | "kariyer"
  | "defter";

export interface Hit {
  panel: PanelKey;
  facility?: FacilityKey;
  label: string;
}

export interface Clickable {
  obj: THREE.Object3D;
  hit: Hit;
}

export const FACILITY_COLORS: Record<FacilityKey, number> = {
  showroom: 0xf5a524,
  atolye: 0x5aa9ff,
  yikama: 0x3ecf8e,
  parca: 0xc792ea,
  kafeterya: 0xffd166,
  pompa: 0xff8c5c,
  otopark: 0x8b99b8,
};

export const FACILITY_NAMES: Record<FacilityKey, string> = {
  showroom: "🏢 Vitrin",
  atolye: "🔧 Tamirhane",
  yikama: "🧽 Oto Yıkama",
  parca: "🛞 Yedek Parça",
  kafeterya: "☕ Kafeterya",
  pompa: "⛽ Pompa",
  otopark: "🅿️ Otopark",
};

// Parsel yerleşimi: [x, z, genişlik, derinlik]
export const LOTS: Record<FacilityKey, [number, number, number, number]> = {
  showroom: [-13, 2.5, 9, 6],
  atolye: [-3.5, 3, 6, 5],
  yikama: [3.5, 3, 6, 5],
  pompa: [11, 2.5, 7, 5.5],
  otopark: [-13, -5.5, 9, 5],
  kafeterya: [-4.5, -5.5, 5, 4],
  parca: [2.5, -5.5, 6, 4],
};

export const FACILITY_PANEL: Record<FacilityKey, PanelKey> = {
  showroom: "galeri",
  atolye: "atolye",
  yikama: "tesis",
  parca: "tesis",
  kafeterya: "tesis",
  pompa: "tesis",
  otopark: "tesis",
};

export const CAR_COLORS = [0xc0473e, 0x3e6ec0, 0x3ec06b, 0xc0a23e, 0x8e8e8e, 0xd8d8d8, 0x5a3ec0];

/** Kameranın uçabileceği yerler */
export type FlyTarget = FacilityKey | "pazar" | "lig" | "ofis" | "avukat" | "borsa" | "ihracat" | "musteri" | "overview";
