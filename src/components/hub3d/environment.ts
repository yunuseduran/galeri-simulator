import * as THREE from "three";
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

  return {
    update(hour: number, dt: number) {
      let sky = skyDay;
      let sunI = 1.6;
      let hemiI = 1.0;
      if (hour >= 21) {
        sky = skyNight;
        sunI = 0.3;
        hemiI = 0.55;
      } else if (hour >= 17) {
        sky = skyEve;
        sunI = 0.95;
        hemiI = 0.75;
      }
      const k = Math.min(1, dt * 2);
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
    new THREE.MeshLambertMaterial({ color: 0x28381f })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  scene.add(grass);

  const parcel = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 20),
    new THREE.MeshLambertMaterial({ color: 0x33405a })
  );
  parcel.rotation.x = -Math.PI / 2;
  parcel.position.set(0, 0, -0.5);
  scene.add(parcel);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 4.6),
    new THREE.MeshLambertMaterial({ color: 0x3a3a40 })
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
    new THREE.MeshLambertMaterial({ color: 0x7a8296 })
  );
  sidewalk.rotation.x = -Math.PI / 2;
  sidewalk.position.set(0, 0.015, 9);
  scene.add(sidewalk);

  for (const o of scene.children) {
    if ((o as THREE.Mesh).isMesh) o.receiveShadow = true;
  }

  return {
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
