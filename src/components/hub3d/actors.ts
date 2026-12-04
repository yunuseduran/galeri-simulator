import * as THREE from "three";
import { facilityLevel } from "../../game/facilities";
import type { GameState } from "../../types";
import { markShadows } from "./environment";
import { makeCar, makePerson } from "./fallbacks";
import { makeEmojiSprite, makeLabel } from "./labels";
import type { ModelLibrary } from "./models";
import { LOTS, type Clickable } from "./layout";

/** Hareketli her şey: trafik, yayalar, kıvılcım, köpük, bulut, pompa müşterisi */
export function createActors(scene: THREE.Scene, clickables: Clickable[]) {
  // ---- aktörler ----
  const roadCars: { g: THREE.Group; speed: number; dir: 1 | -1 }[] = [];
  for (let i = 0; i < 6; i++) {
    const dir = (i % 2 === 0 ? 1 : -1) as 1 | -1;
    const g = new THREE.Group().add(makeCar(null, i));
    g.position.set(-30 + i * 12, 0, dir === 1 ? 13 : 11);
    g.rotation.y = dir === 1 ? 0 : Math.PI;
    roadCars.push({ g, speed: 5 + Math.random() * 5, dir });
    markShadows(g);
    scene.add(g);
  }

  const walkers: { g: THREE.Group; x: number; target: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group().add(makePerson(null, i));
    g.position.set(-14 + i * 4, 0, 8.3);
    g.visible = false;
    markShadows(g);
    walkers.push({ g, x: -14 + i * 4, target: -8 + Math.random() * 10 });
    scene.add(g);
    // yürüyen müşteriye tıklamak Müşteriler panelini açar
    clickables.push({ obj: g, hit: { panel: "musteri", label: "🧑 Müşteri" } });
  }

  // kıvılcımlar (atölye)
  const sparkGeo = new THREE.BufferGeometry();
  const sparkCount = 30;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkVel: number[] = [];
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3] = LOTS.atolye[0];
    sparkPos[i * 3 + 1] = 1;
    sparkPos[i * 3 + 2] = LOTS.atolye[1] + 1.6;
    sparkVel.push((Math.random() - 0.5) * 2, Math.random() * 2.5, (Math.random() - 0.5) * 2);
  }
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({ color: 0xffc03c, size: 0.12, transparent: true, opacity: 0.95 })
  );
  sparks.visible = false;
  scene.add(sparks);

  // köpükler (yıkama)
  const bubbles: THREE.Mesh[] = [];
  const bubbleMat = new THREE.MeshLambertMaterial({
    color: 0xdff2ff,
    transparent: true,
    opacity: 0.65,
  });
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bubbleMat);
    b.position.set(
      LOTS.yikama[0] + (Math.random() - 0.5) * 3,
      0.5 + Math.random() * 2,
      LOTS.yikama[1] + 1.4
    );
    b.visible = false;
    bubbles.push(b);
    scene.add(b);
  }

  // bulutlar
  const clouds: THREE.Sprite[] = [];
  for (let i = 0; i < 3; i++) {
    const s = makeEmojiSprite("☁️", 2.2);
    s.position.set(-20 + i * 18, 13 + i * 1.5, -6 - i * 3);
    clouds.push(s);
    scene.add(s);
  }

  // pompa müşterisi
  const pompaCar = new THREE.Group().add(makeCar(null, 1));
  markShadows(pompaCar);
  pompaCar.visible = false;
  scene.add(pompaCar);
  let pompaPhase = 0; // 0 bekle, 1 geliyor, 2 dolduruyor, 3 gidiyor
  let pompaT = 4;
  const moneySprite = makeLabel("+₺", 0.8);
  moneySprite.visible = false;
  scene.add(moneySprite);
  let moneyT = 0;

  /** yürüme animasyonu olan modeller için */
  const mixers: (THREE.AnimationMixer | null)[] = walkers.map(() => null);

  function replace(holder: THREE.Group, model: THREE.Group) {
    markShadows(model);
    holder.clear();
    holder.add(model);
  }

  return {
    setModels(lib: ModelLibrary) {
      roadCars.forEach((c, i) => replace(c.g, makeCar(lib, i)));
      replace(pompaCar, makeCar(lib, 1));
      walkers.forEach((w, i) => {
        const person = makePerson(lib, i);
        replace(w.g, person);
        const walk = (person.userData.clips as THREE.AnimationClip[] | undefined)?.find((c) => c.name === "walk");
        if (!walk) return;
        const mixer = new THREE.AnimationMixer(person);
        mixer.clipAction(walk).play();
        mixers[i] = mixer;
      });
    },
    update(g: GameState, dt: number, t: number) {
      // trafik
      for (const c of roadCars) {
        c.g.position.x += c.dir * c.speed * dt;
        if (c.g.position.x > 32) c.g.position.x = -32;
        if (c.g.position.x < -32) c.g.position.x = 32;
      }

      // yayalar (müşteri varsa)
      const showWalkers = g.customers.length > 0;
      walkers.forEach((w, i) => {
        w.g.visible = showWalkers && i < Math.min(3, g.customers.length);
        if (!w.g.visible) return;
        const dir = Math.sign(w.target - w.x);
        w.x += dir * 0.9 * dt;
        if (Math.abs(w.x - w.target) < 0.2) w.target = -16 + Math.random() * 14;
        w.g.position.x = w.x;
        const mixer = mixers[i];
        if (mixer) mixer.update(dt);
        w.g.position.y = mixer ? 0 : Math.abs(Math.sin(t * 6 + i)) * 0.05;
        w.g.rotation.z = mixer ? 0 : Math.sin(t * 8 + i * 2) * 0.08; // basit şekilde yürüme salınımı
        w.g.rotation.y = dir > 0 ? 0 : Math.PI;
      });

      // kıvılcımlar
      sparks.visible = g.jobs.length > 0;
      if (sparks.visible) {
        const pos = sparkGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < sparkCount; i++) {
          let px = pos.getX(i) + sparkVel[i * 3] * dt;
          let py = pos.getY(i) + sparkVel[i * 3 + 1] * dt;
          let pz = pos.getZ(i) + sparkVel[i * 3 + 2] * dt;
          sparkVel[i * 3 + 1] -= 6 * dt;
          if (py < 0.05) {
            px = LOTS.atolye[0] + (Math.random() - 0.5) * 1.5;
            py = 1 + Math.random() * 0.5;
            pz = LOTS.atolye[1] + 1.6;
            sparkVel[i * 3] = (Math.random() - 0.5) * 2;
            sparkVel[i * 3 + 1] = Math.random() * 2.5;
            sparkVel[i * 3 + 2] = (Math.random() - 0.5) * 2;
          }
          pos.setXYZ(i, px, py, pz);
        }
        pos.needsUpdate = true;
      }

      // köpükler
      const washOn = facilityLevel(g, "yikama") > 0;
      for (const b of bubbles) {
        b.visible = washOn;
        if (!washOn) continue;
        b.position.y += 0.5 * dt;
        if (b.position.y > 3) {
          b.position.set(
            LOTS.yikama[0] + (Math.random() - 0.5) * 3,
            0.4,
            LOTS.yikama[1] + 1.4
          );
        }
      }

      // bulutlar
      for (const c of clouds) {
        c.position.x += 0.35 * dt;
        if (c.position.x > 30) c.position.x = -30;
      }

      // pompa müşterisi döngüsü
      if (facilityLevel(g, "pompa") > 0) {
        pompaT -= dt;
        const slotX = LOTS.pompa[0];
        const slotZ = LOTS.pompa[1] + 2.2;
        if (pompaPhase === 0 && pompaT <= 0) {
          pompaPhase = 1;
          pompaCar.visible = true;
          pompaCar.position.set(-30, 0, 13);
          pompaCar.rotation.y = 0;
        } else if (pompaPhase === 1) {
          const dx = slotX - pompaCar.position.x;
          const dz = slotZ - pompaCar.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.3) {
            pompaPhase = 2;
            pompaT = 2.5;
          } else {
            pompaCar.position.x += (dx / dist) * 6 * dt;
            pompaCar.position.z += (dz / dist) * 6 * dt;
            pompaCar.rotation.y = -Math.atan2(dz, dx);
          }
        } else if (pompaPhase === 2) {
          if (pompaT <= 0) {
            pompaPhase = 3;
            moneySprite.position.set(slotX, 2.2, slotZ);
            moneySprite.visible = true;
            moneyT = 1.4;
          }
        } else if (pompaPhase === 3) {
          pompaCar.position.x += 7 * dt;
          pompaCar.rotation.y = 0;
          if (pompaCar.position.x > 32) {
            pompaCar.visible = false;
            pompaPhase = 0;
            pompaT = 6 + Math.random() * 6;
          }
        }
      } else {
        pompaCar.visible = false;
      }
      if (moneySprite.visible) {
        moneyT -= dt;
        moneySprite.position.y += 0.8 * dt;
        (moneySprite.material as THREE.SpriteMaterial).opacity = Math.max(0, moneyT / 1.4);
        if (moneyT <= 0) moneySprite.visible = false;
      }
    },
  };
}
