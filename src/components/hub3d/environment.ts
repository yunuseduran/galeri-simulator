import * as THREE from "three";
import type { ModelKey, ModelLibrary } from "./models";
import { scatter, type Spot } from "./props";
import type { Quality } from "./render-policy";

/** Katı yüzeyler gölge düşürür ve alır; saydam camlar karışmaz */
export function markShadows(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material as THREE.Material;
    if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial || m.transparent) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

/** Güneş, gök ışığı ve oyun saatine göre gökyüzü */
export function createLighting(scene: THREE.Scene) {
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a4438, 1.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0cc, 1.6);
  sun.position.set(20, 30, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 24, bottom: -24, near: 5, far: 80 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const skyDay = new THREE.Color(0x8fc3e8);
  const skyEve = new THREE.Color(0xc96a4a);
  const skyNight = new THREE.Color(0x0c1030);

  let first = true;

  return {
    update(hour: number, dt: number) {
      let sky = skyDay;
      let sunI = 1.6;
      let hemiI = 1.1;
      if (hour >= 21) {
        sky = skyNight;
        sunI = 0.45;
        hemiI = 0.8;
      } else if (hour >= 17) {
        sky = skyEve;
        sunI = 1.0;
        hemiI = 0.9;
      }
      const k = first ? 1 : Math.min(1, dt * 2);
      first = false;
      (scene.background as THREE.Color | null) ??= sky.clone();
      (scene.background as THREE.Color).lerp(sky, k);
      scene.fog?.color.copy(scene.background as THREE.Color);
      sun.intensity += (sunI - sun.intensity) * k;
      hemi.intensity += (hemiI - hemi.intensity) * k;
    },
    applyQuality(q: Quality) {
      sun.castShadow = q === 0;
    },
  };
}

/** Işıklar, zemin ve yol */
export function createEnvironment(scene: THREE.Scene) {
  const lighting = createLighting(scene);

  // ---- zemin, parsel, yol ----
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshLambertMaterial({ color: 0x5f8a48 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  scene.add(grass);

  const parcel = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 20),
    new THREE.MeshLambertMaterial({ color: 0x8d93a3 })
  );
  parcel.rotation.x = -Math.PI / 2;
  parcel.position.set(0, 0, -0.5);
  scene.add(parcel);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 4.6),
    new THREE.MeshLambertMaterial({ color: 0x484a52 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.01, 12);
  scene.add(road);
  // şerit çizgileri
  for (let i = -14; i <= 14; i++) {
    const dash = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xd8d8d8 })
    );
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(i * 4, 0.02, 12);
    scene.add(dash);
  }
  // kaldırım
  const sidewalk = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 1.4),
    new THREE.MeshLambertMaterial({ color: 0xc4c8d2 })
  );
  sidewalk.rotation.x = -Math.PI / 2;
  sidewalk.position.set(0, 0.015, 9);
  scene.add(sidewalk);

  for (const o of scene.children) {
    if ((o as THREE.Mesh).isMesh) o.receiveShadow = true;
  }

  /** Arka plan: ağaçlar, uzak binalar, sokak lambaları. Tıklanmaz. */
  function setModels(lib: ModelLibrary) {
    const place = (key: ModelKey, height: number, spots: Spot[]) => {
      const model = lib.clone(key);
      if (!model) return;
      const group = scatter(model, height, spots);
      markShadows(group);
      scene.add(group);
    };
    const row = (from: number, step: number, count: number, z: number, turn = 0): Spot[] =>
      Array.from({ length: count }, (_, i) => ({ x: from + i * step, z, turn }));
    const column = (x: number, zs: number[]): Spot[] => zs.map((z) => ({ x, z }));
    place("tree-large", 2.4, [...row(-18, 6.4, 7, -15.5), ...column(-21.5, [-8, -2, 4]), ...column(22, [-9, -1, 6])]);
    place("tree-small", 1.6, [...row(-15, 6.4, 6, -14.2), ...row(-26, 7.5, 8, 16.6), ...column(-23, [-5, 1, 7])]);
    place("far-1", 6, row(-30, 17, 4, -24));
    place("far-2", 8, row(-23, 17, 4, -26));
    place("far-3", 5, [...row(-16, 19, 3, -22), { x: -29, z: -8, turn: Math.PI / 2 }]);
    place("far-4", 4, [{ x: 29, z: -10, turn: -Math.PI / 2 }, { x: 29, z: 3, turn: -Math.PI / 2 }, { x: -29, z: 4, turn: Math.PI / 2 }]);
    place("lamp", 2.6, row(-24, 8, 7, 9.2, Math.PI));
  }

  return {
    setModels,
    applyQuality: lighting.applyQuality,
    update(hour: number, dt: number, windowMats: THREE.MeshLambertMaterial[]) {
      lighting.update(hour, dt);
      const winGlow = hour >= 21 ? 0.9 : hour >= 17 ? 0.4 : 0;
      for (const m of windowMats) {
        m.emissiveIntensity += (winGlow - m.emissiveIntensity) * Math.min(1, dt * 2);
      }
    },
  };
}
