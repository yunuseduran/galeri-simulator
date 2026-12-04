import * as THREE from "three";
import { facilityLevel, type FacilityKey } from "../../game/facilities";
import type { GameState } from "../../types";
import { markShadows } from "./environment";
import { makeCar } from "./fallbacks";
import { labelText, makeEmojiSprite, makeLabel } from "./labels";
import { FACILITY_COLORS, FACILITY_NAMES, FACILITY_PANEL, LOTS, type Clickable } from "./layout";
import type { ModelKey, ModelLibrary } from "./models";
import { block, scatter, type Spot } from "./props";

const KEYS = Object.keys(LOTS) as FacilityKey[];

/** Parsellerde görünen araç sayısı */
function shownCars(g: GameState, key: FacilityKey, level: number): number {
  if (level === 0) return 0;
  if (key === "showroom") return Math.min(3, g.inventory.length);
  if (key === "otopark") return Math.min(level, Math.max(0, g.inventory.length - 4));
  return 0;
}

/** Değişince tesisin yeniden kurulması gereken her şey */
export function facilitySignature(g: GameState, key: FacilityKey): string {
  const level = facilityLevel(g, key);
  return `${level}:${shownCars(g, key, level)}`;
}

function flat(w: number, h: number, d: number, color: number, x = 0, y = h / 2, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  return m;
}

function at<T extends THREE.Object3D>(obj: T, x: number, z: number, y = 0, turn = 0): T {
  obj.position.set(x, y, z);
  obj.rotation.y = turn;
  return obj;
}

/** Küçük süs modeli; yüklenemediyse hiç konmaz */
function prop(lib: ModelLibrary | null, key: ModelKey, w: number, x: number, z: number): THREE.Group | null {
  return lib?.clone(key) ? at(block(lib, key, w, w, w * 2, 0), x, z, 0.1) : null;
}

/** Tesis binaları: seviyeye göre kurulur, seviye değişince inşaat animasyonuyla yenilenir */
export function createFacilities(scene: THREE.Scene, getState: () => GameState, clickables: Clickable[]) {
  let lib: ModelLibrary | null = null;
  // vitrin camı ve kapı lambaları: tek malzeme, geceleri yanar
  const glow = new THREE.MeshLambertMaterial({
    color: 0xbfe0ff,
    emissive: 0xffd98a,
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0.55,
  });
  const windowMats = [glow];
  const buildingGroups = new Map<FacilityKey, THREE.Group>();
  const signatures = new Map<FacilityKey, string>();
  const levels = new Map<FacilityKey, number>();
  // inşaat animasyonu: bina tozu dumanıyla yerden yükselir, üstünde çekiç sallanır
  const constructionAnims: { g: THREE.Group; t: number; hammer: THREE.Sprite; x: number; z: number; w: number }[] = [];
  const dust: { s: THREE.Sprite; vx: number; vz: number; life: number }[] = [];

  function emptyLot(g: THREE.Group, key: FacilityKey, w: number, d: number) {
    g.add(flat(w, 0.08, d, 0x9a8a6a));
    const spots: Spot[] = [];
    const along = (from: number, to: number, make: (v: number) => Spot) => {
      const n = Math.max(1, Math.round((to - from) / 1.05));
      for (let i = 0; i < n; i++) spots.push(make(from + ((i + 0.5) * (to - from)) / n));
    };
    along(-w / 2, w / 2, (x) => ({ x, z: -d / 2 + 0.1 }));
    along(-w / 2, -w * 0.18, (x) => ({ x, z: d / 2 - 0.1 }));
    along(w * 0.18, w / 2, (x) => ({ x, z: d / 2 - 0.1 }));
    along(-d / 2, d / 2, (z) => ({ x: -w / 2 + 0.1, z, turn: Math.PI / 2 }));
    along(-d / 2, d / 2, (z) => ({ x: w / 2 - 0.1, z, turn: Math.PI / 2 }));
    const fence = lib?.clone("fence");
    if (fence) g.add(scatter(fence, 0.6, spots));
    else for (const s of spots) g.add(at(flat(1, 0.4, 0.1, 0xd8cdb0), s.x, s.z, 0.2, s.turn));
    // satılık tabelası
    g.add(flat(0.12, 1.2, 0.12, 0x5b4a30), flat(1.5, 0.75, 0.1, 0xf5a524, 0, 1.35, 0));
    g.add(at(makeLabel(`Satılık Arsa · ${labelText(FACILITY_NAMES[key])}`, 0.75), 0, 0, 2.35));
  }

  /** Seviyesi 1 ve üstü tesis; dönen değer tabela yüksekliği */
  function builtLot(g: THREE.Group, key: FacilityKey, w: number, d: number, level: number): number {
    const color = FACILITY_COLORS[key];
    const cars = shownCars(getState(), key, level);
    const grow = 1 + 0.14 * (level - 1);
    const maxH = 3.4;
    g.add(flat(w, 0.1, d, key === "otopark" ? 0x4b5162 : 0xb9bec9));
    g.add(flat(w, 0.12, 0.18, color, 0, 0.07, d / 2 - 0.09)); // parsel rengi

    if (key === "otopark") {
      for (let i = 0; i < 3; i++) g.add(flat(0.1, 0.02, d - 1, 0xe8edf7, -w / 2 + (i + 1) * (w / 4), 0.11, 0));
      for (let i = 0; i < cars; i++) g.add(at(makeCar(lib, i + 3), -w / 2 + 1.2 + i * 2.2, 0, 0.1, Math.PI / 2));
      return 2;
    }

    /** Binayı koyar; dönen kutu parsel koordinatlarındadır */
    const place = (model: ModelKey, bw: number, bd: number, x: number, z: number): THREE.Box3 => {
      const b = block(lib, model, bw, bd, maxH, color);
      b.scale.y = grow;
      g.add(at(b, x, z, 0.1));
      b.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(b);
      g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow), x, box.max.z + 0.08, 1));
      return box;
    };
    const add = (o: THREE.Object3D | null) => o && g.add(o);

    if (key === "showroom") {
      const shop = place(level > 1 ? "shop-wide" : "shop-low", w * 0.9, d * 0.52, 0, -d * 0.2);
      // zemin kat vitrin camı, ön cepheye yapışık
      const glass = new THREE.Mesh(new THREE.BoxGeometry((shop.max.x - shop.min.x) * 0.92, 0.75, 0.04), glow);
      g.add(at(glass, 0, shop.max.z + 0.03, 0.5));
      for (let i = 0; i < cars; i++) g.add(at(makeCar(lib, i), -w * 0.3 + i * w * 0.3, d * 0.31, 0.1, -0.35));
      add(prop(lib, "planter", 0.7, -w / 2 + 0.5, d / 2 - 0.6));
      add(prop(lib, "planter", 0.7, w / 2 - 0.5, d / 2 - 0.6));
      return shop.max.y;
    }
    if (key === "atolye") {
      const top = place("garage", w * 0.85, d * 0.65, 0, -d * 0.14).max.y;
      add(prop(lib, "cone", 0.3, -w * 0.3, d * 0.32));
      add(prop(lib, "cone", 0.3, w * 0.3, d * 0.32));
      return top;
    }
    if (key === "yikama") {
      g.add(flat(w * 0.7, 0.04, d * 0.32, 0x5aa9ff, 0, 0.12, d * 0.27)); // ıslak zemin
      return place("wash", w * 0.92, d * 0.5, 0, -d * 0.2).max.y;
    }
    if (key === "parca") {
      add(prop(lib, "cone", 0.3, w * 0.38, d * 0.3));
      return place("parts", w * 0.85, d * 0.65, 0, -d * 0.12).max.y;
    }
    if (key === "kafeterya") {
      add(prop(lib, "parasol", 1.1, -w * 0.25, d * 0.28));
      add(prop(lib, "parasol", 1.1, w * 0.25, d * 0.28));
      return place("shop-small", w * 0.75, d * 0.55, 0, -d * 0.18).max.y;
    }
    // pompa: arkada dükkân, önde kanopi ve pompalar (parsel içinde)
    place("shop-corner", w * 0.55, d * 0.36, 0, -d * 0.3);
    for (const px of [-1.5, 1.5]) g.add(flat(0.4, 1, 0.4, 0xff5c4d, px, 0.6, d * 0.14), flat(0.42, 0.2, 0.42, 0xffffff, px, 1.2, d * 0.14));
    for (const px of [-w / 2 + 0.5, w / 2 - 0.5]) g.add(flat(0.16, 2.5, 0.16, 0x8b99b8, px, 1.35, d * 0.14));
    g.add(flat(w * 0.95, 0.22, 2.1, 0xf4f6fb, 0, 2.7, d * 0.14), flat(w * 0.95, 0.1, 2.12, color, 0, 2.55, d * 0.14));
    return 2.9;
  }

  function buildFacility(key: FacilityKey, animate = false) {
    const old = buildingGroups.get(key);
    // tıklama önceliği listedeki sıraya bağlı: yeni bina eskisinin yerine girer
    const slot = old ? clickables.findIndex((c) => c.obj === old) : -1;
    if (old) {
      scene.remove(old);
      const running = constructionAnims.findIndex((a) => a.g === old);
      if (running >= 0) scene.remove(constructionAnims.splice(running, 1)[0].hammer);
    }
    const [x, z, w, d] = LOTS[key];
    const level = facilityLevel(getState(), key);
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    if (level === 0) emptyLot(g, key, w, d);
    else {
      const top = builtLot(g, key, w, d, level);
      g.add(at(makeLabel(`${FACILITY_NAMES[key]} ${"★".repeat(level)}`, 0.9), 0, 0, top + 0.9));
    }

    markShadows(g);
    scene.add(g);
    buildingGroups.set(key, g);
    levels.set(key, level);
    signatures.set(key, facilitySignature(getState(), key));
    const entry = { obj: g, hit: { panel: FACILITY_PANEL[key], facility: key, label: FACILITY_NAMES[key] } };
    if (slot >= 0) clickables[slot] = entry;
    else clickables.push(entry);

    if (animate && level > 0) {
      g.scale.y = 0.05;
      const hammer = makeEmojiSprite("🔨", 0.9);
      hammer.position.set(x, 4.4, z);
      scene.add(hammer);
      constructionAnims.push({ g, t: 0, hammer, x, z, w });
    }
  }

  KEYS.forEach((k) => buildFacility(k));

  return {
    windowMats,
    setModels(models: ModelLibrary) {
      lib = models;
      KEYS.forEach((k) => buildFacility(k));
    },
    update(dt: number) {
      const g = getState();
      for (const key of KEYS) {
        // seviye değiştiyse inşaat animasyonu; yalnızca araçlar değiştiyse sessizce yenile
        if (signatures.get(key) !== facilitySignature(g, key)) buildFacility(key, levels.get(key) !== facilityLevel(g, key));
      }

      // inşaat animasyonları: bina yükselir, çekiç sallanır, toz savrulur
      for (let i = constructionAnims.length - 1; i >= 0; i--) {
        const a = constructionAnims[i];
        a.t += dt;
        const p = Math.min(1, a.t / 1.3);
        const ease = 1 - Math.pow(1 - p, 3);
        a.g.scale.y = 0.05 + ease * 0.95;
        a.hammer.position.y = 4.2 + Math.sin(a.t * 12) * 0.5;
        a.hammer.material.rotation = Math.sin(a.t * 12) * 0.5;
        if (p < 1 && Math.random() < 0.4) {
          const s = makeEmojiSprite("💨", 0.45);
          const ang = Math.random() * Math.PI * 2;
          s.position.set(a.x + Math.cos(ang) * (a.w / 2), 0.3, a.z + Math.sin(ang) * 1.6);
          scene.add(s);
          dust.push({ s, vx: Math.cos(ang) * 1.4, vz: Math.sin(ang) * 1.4, life: 0.9 });
        }
        if (p >= 1) {
          a.g.scale.y = 1;
          scene.remove(a.hammer);
          constructionAnims.splice(i, 1);
        }
      }
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.life -= dt;
        d.s.position.x += d.vx * dt;
        d.s.position.z += d.vz * dt;
        d.s.position.y += 0.6 * dt;
        (d.s.material as THREE.SpriteMaterial).opacity = Math.max(0, d.life / 0.9);
        if (d.life <= 0) {
          scene.remove(d.s);
          dust.splice(i, 1);
        }
      }
    },
  };
}
