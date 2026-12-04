import * as THREE from "three";
import { facilityLevel, type FacilityKey } from "../../game/facilities";
import type { GameState } from "../../types";
import { makeCar } from "./fallbacks";
import { markShadows } from "./environment";
import { makeLabelSprite } from "./labels";
import type { ModelLibrary } from "./models";
import { FACILITY_COLORS, FACILITY_NAMES, FACILITY_PANEL, LOTS, type Clickable } from "./layout";

/** Tesis binaları: seviyeye göre kurulur, seviye değişince inşaat animasyonuyla yenilenir */
export function createFacilities(scene: THREE.Scene, getState: () => GameState, clickables: Clickable[]) {
  let lib: ModelLibrary | null = null;
  const windowMats: THREE.MeshLambertMaterial[] = [];
  const buildingGroups = new Map<FacilityKey, THREE.Group>();
  const lastLevels = new Map<FacilityKey, number>();
  // inşaat animasyonu: bina tozu dumanıyla yerden yükselir, üstünde çekiç sallanır
  const constructionAnims: { g: THREE.Group; t: number; hammer: THREE.Sprite; x: number; z: number; w: number }[] = [];
  const dust: { s: THREE.Sprite; vx: number; vz: number; life: number }[] = [];

  function buildFacility(key: FacilityKey, animate = false) {
    const old = buildingGroups.get(key);
    // tıklama önceliği listedeki sıraya bağlı: yeni bina eskisinin yerine girer
    const slot = old ? clickables.findIndex((c) => c.obj === old) : -1;
    if (old) scene.remove(old);
    const [x, z, w, d] = LOTS[key];
    const level = facilityLevel(getState(), key);
    const color = FACILITY_COLORS[key];
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    if (level === 0) {
      // boş arsa: koyu zemin + tabela
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.08, d),
        new THREE.MeshLambertMaterial({ color: 0x1d2618 })
      );
      pad.position.y = 0.04;
      g.add(pad);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.0, 0.08),
        new THREE.MeshLambertMaterial({ color: 0x4a6741 })
      );
      sign.position.set(0, 0.9, d / 2 - 0.3);
      g.add(sign);
      const label = makeLabelSprite(FACILITY_NAMES[key].split(" ")[0] + " + İnşa Et", 0.85);
      label.position.set(0, 2.1, 0);
      g.add(label);
    } else if (key === "otopark") {
      // düz otopark: çizgili asfalt + park halinde araçlar
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.08, d),
        new THREE.MeshLambertMaterial({ color: 0x2b3448 })
      );
      pad.position.y = 0.04;
      g.add(pad);
      for (let i = 0; i < 3; i++) {
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(0.12, d - 1),
          new THREE.MeshBasicMaterial({ color: 0x5a6a8a })
        );
        line.rotation.x = -Math.PI / 2;
        line.position.set(-w / 2 + (i + 1) * (w / 4), 0.09, 0);
        g.add(line);
      }
      const extra = Math.max(0, getState().inventory.length - 4);
      for (let i = 0; i < Math.min(extra, level); i++) {
        const car = makeCar(lib, i + 3);
        car.scale.setScalar(0.85);
        car.position.set(-w / 2 + 1.4 + i * 2.4, 0.04, 0);
        car.rotation.y = Math.PI / 2;
        g.add(car);
      }
      const label = makeLabelSprite(`🅿️ Otopark ${"★".repeat(level)}`, 0.8);
      label.position.set(0, 2.2, 0);
      g.add(label);
    } else {
      const h = 1.9 + level * 0.55;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshLambertMaterial({ color: 0x2a3550 })
      );
      body.position.y = h / 2;
      g.add(body);
      // renkli çatı bandı
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3),
        new THREE.MeshLambertMaterial({ color })
      );
      roof.position.y = h + 0.17;
      g.add(roof);
      // ön cam / pencere (geceleri yanar)
      const winMat = new THREE.MeshLambertMaterial({
        color: 0x8fb8e8,
        emissive: 0xffdc82,
        emissiveIntensity: 0,
        transparent: true,
        opacity: 0.9,
      });
      windowMats.push(winMat);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.8, h - 0.9), winMat);
      win.position.set(0, h / 2, d / 2 + 0.01);
      g.add(win);

      // türe özel süsler
      if (key === "showroom") {
        // vitrindeki gerçek araçlar
        const count = Math.min(3, getState().inventory.length);
        for (let i = 0; i < count; i++) {
          const car = makeCar(lib, i);
          car.scale.setScalar(0.8);
          car.position.set(-w / 2 + 1.8 + i * 2.6, 0.05, d / 2 + 0.9);
          g.add(car);
        }
      } else if (key === "pompa") {
        // kanopi + pompalar
        for (const px of [-1.6, 1.6]) {
          const pump = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 1.1, 0.5),
            new THREE.MeshLambertMaterial({ color: 0xff8c5c })
          );
          pump.position.set(px, 0.55, d / 2 + 1.6);
          g.add(pump);
        }
        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(w, 0.25, 3),
          new THREE.MeshLambertMaterial({ color: 0xe8edf7 })
        );
        canopy.position.set(0, 2.6, d / 2 + 1.6);
        g.add(canopy);
        for (const px of [-w / 2 + 0.4, w / 2 - 0.4]) {
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8),
            new THREE.MeshLambertMaterial({ color: 0x8b99b8 })
          );
          pole.position.set(px, 1.3, d / 2 + 1.6);
          g.add(pole);
        }
      }

      const label = makeLabelSprite(`${FACILITY_NAMES[key]} ${"★".repeat(level)}`, 0.9);
      label.position.set(0, h + 1.5, 0);
      g.add(label);
    }

    markShadows(g);
    scene.add(g);
    buildingGroups.set(key, g);
    lastLevels.set(key, level);
    const entry = { obj: g, hit: { panel: FACILITY_PANEL[key], facility: key, label: FACILITY_NAMES[key] } };
    if (slot >= 0) clickables[slot] = entry;
    else clickables.push(entry);

    if (animate && level > 0) {
      g.scale.y = 0.05;
      const hammer = makeLabelSprite("🔨", 0.9);
      hammer.position.set(x, 4.4, z);
      scene.add(hammer);
      constructionAnims.push({ g, t: 0, hammer, x, z, w });
    }
  }

  (Object.keys(LOTS) as FacilityKey[]).forEach((k) => buildFacility(k));

  return {
    windowMats,
    setModels(models: ModelLibrary) {
      lib = models;
      (Object.keys(LOTS) as FacilityKey[]).forEach((k) => buildFacility(k));
    },
    update(dt: number) {
      const g = getState();
      // seviye değiştiyse binayı inşaat animasyonuyla yeniden kur
      for (const key of Object.keys(LOTS) as FacilityKey[]) {
        if (lastLevels.get(key) !== facilityLevel(g, key)) buildFacility(key, true);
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
          const s = makeLabelSprite("💨", 0.45);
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

/** Sabit yapılar: pano, bayrak, ofis, avukat, borsa, ihracat */
export function createLandmarks(scene: THREE.Scene, clickables: Clickable[]) {
  // ---- ek tıklanabilirler: reklam panosu (Pazar) + bayrak (Lig) + ofis (Ofis) ----
  const billboard = new THREE.Group();
  billboard.position.set(17.5, 0, 8.6);
  const bbPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 3.4, 8),
    new THREE.MeshLambertMaterial({ color: 0x4a5675 })
  );
  bbPole.position.y = 1.7;
  billboard.add(bbPole);
  const bbPanel = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 2.2, 0.2),
    new THREE.MeshLambertMaterial({ color: 0x151c2e })
  );
  bbPanel.position.y = 4.2;
  billboard.add(bbPanel);
  const bbLabel = makeLabelSprite("🛒 İLANLAR", 0.9);
  bbLabel.position.set(0, 4.2, 0.3);
  billboard.add(bbLabel);
  markShadows(billboard);
  scene.add(billboard);
  clickables.push({ obj: billboard, hit: { panel: "pazar", label: "🛒 İlan Pazarı" } });

  const flag = new THREE.Group();
  flag.position.set(17.5, 0, -4);
  const fPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 5, 8),
    new THREE.MeshLambertMaterial({ color: 0x8b99b8 })
  );
  fPole.position.y = 2.5;
  flag.add(fPole);
  const fCloth = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.2),
    new THREE.MeshLambertMaterial({ color: 0xf5a524, side: THREE.DoubleSide })
  );
  fCloth.position.set(1.15, 4.3, 0);
  flag.add(fCloth);
  const fLabel = makeLabelSprite("🏆 Lig", 0.8);
  fLabel.position.set(0, 6, 0);
  flag.add(fLabel);
  markShadows(flag);
  scene.add(flag);
  clickables.push({ obj: flag, hit: { panel: "lig", label: "🏆 Lig" } });

  const office = new THREE.Group();
  office.position.set(10.5, 0, -5.5);
  const oBody = new THREE.Mesh(
    new THREE.BoxGeometry(4, 2.4, 3.4),
    new THREE.MeshLambertMaterial({ color: 0x2a3550 })
  );
  oBody.position.y = 1.2;
  office.add(oBody);
  const oRoof = new THREE.Mesh(
    new THREE.BoxGeometry(4.3, 0.3, 3.7),
    new THREE.MeshLambertMaterial({ color: 0x3ecf8e })
  );
  oRoof.position.y = 2.55;
  office.add(oRoof);
  const oLabel = makeLabelSprite("🏦 Ofis", 0.8);
  oLabel.position.set(0, 3.8, 0);
  office.add(oLabel);
  markShadows(office);
  scene.add(office);
  clickables.push({ obj: office, hit: { panel: "ofis", label: "🏦 Ofis" } });

  // Avukat bürosu: tıklanınca Hukuk paneli açılır
  const lawyerOffice = new THREE.Group();
  lawyerOffice.position.set(17.5, 0, 2.5);
  const lBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.6, 3),
    new THREE.MeshLambertMaterial({ color: 0x2a3550 })
  );
  lBody.position.y = 1.3;
  lawyerOffice.add(lBody);
  const lRoof = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 0.3, 3.3),
    new THREE.MeshLambertMaterial({ color: 0xb08d57 })
  );
  lRoof.position.y = 2.75;
  lawyerOffice.add(lRoof);
  for (const px of [-1.1, 0, 1.1]) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8),
      new THREE.MeshLambertMaterial({ color: 0xe8edf7 })
    );
    col.position.set(px, 1.2, 1.7);
    lawyerOffice.add(col);
  }
  const lLabel = makeLabelSprite("⚖️ Avukat", 0.8);
  lLabel.position.set(0, 4, 0);
  lawyerOffice.add(lLabel);
  markShadows(lawyerOffice);
  scene.add(lawyerOffice);
  clickables.push({ obj: lawyerOffice, hit: { panel: "avukat", label: "⚖️ Avukat" } });

  // Borsa kulesi: cam gövde, tepede yanıp sönen ticker
  const bourse = new THREE.Group();
  bourse.position.set(-3, 0, -11);
  const bTower = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 6, 3.4),
    new THREE.MeshLambertMaterial({ color: 0x2c4a6e })
  );
  bTower.position.y = 3;
  bourse.add(bTower);
  const bGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 5.2),
    new THREE.MeshLambertMaterial({ color: 0x8fb8e8, emissive: 0x3ecf8e, emissiveIntensity: 0.25 })
  );
  bGlass.position.set(0, 3, 1.71);
  bourse.add(bGlass);
  const bLabel = makeLabelSprite("📈 Borsa", 0.9);
  bLabel.position.set(0, 7.3, 0);
  bourse.add(bLabel);
  markShadows(bourse);
  scene.add(bourse);
  clickables.push({ obj: bourse, hit: { panel: "borsa", label: "📈 Borsa" } });

  // İhracat limanı: depo + konteynerler
  const port = new THREE.Group();
  port.position.set(6, 0, -11);
  const pShed = new THREE.Mesh(
    new THREE.BoxGeometry(5, 2.2, 3),
    new THREE.MeshLambertMaterial({ color: 0x3a4560 })
  );
  pShed.position.y = 1.1;
  port.add(pShed);
  [0xc0473e, 0x3e6ec0, 0x3ec06b, 0xc0a23e].forEach((col, i) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.1, 1.1),
      new THREE.MeshLambertMaterial({ color: col })
    );
    box.position.set(-2 + i * 1.4, 0.55 + (i % 2) * 1.1, 2.4);
    port.add(box);
  });
  const crane = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 4.5, 0.25),
    new THREE.MeshLambertMaterial({ color: 0xff8c5c })
  );
  crane.position.set(2.8, 2.25, 1);
  port.add(crane);
  const pLabel = makeLabelSprite("🚢 İhracat", 0.85);
  pLabel.position.set(0, 4.2, 0);
  port.add(pLabel);
  markShadows(port);
  scene.add(port);
  clickables.push({ obj: port, hit: { panel: "ihracat", label: "🚢 İhracat" } });

  return {
    update(t: number) {
      // bayrak dalgalanır
      fCloth.rotation.y = Math.sin(t * 3) * 0.25;
    },
  };
}
