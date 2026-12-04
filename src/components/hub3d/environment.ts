import * as THREE from "three";

/** Işıklar, zemin, yol ve oyun saatine göre gökyüzü */
export function createEnvironment(scene: THREE.Scene) {
  // ---- ışıklar ----
  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x2a3550, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.1);
  sun.position.set(20, 30, 12);
  scene.add(sun);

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

  const skyDay = new THREE.Color(0x8fc3e8);
  const skyEve = new THREE.Color(0xc96a4a);
  const skyNight = new THREE.Color(0x0c1030);

  return {
    update(hour: number, dt: number, windowMats: THREE.MeshLambertMaterial[]) {
      let sky = skyDay;
      let lightI = 1.1;
      let winGlow = 0;
      if (hour >= 21) {
        sky = skyNight;
        lightI = 0.25;
        winGlow = 0.9;
      } else if (hour >= 17) {
        sky = skyEve;
        lightI = 0.6;
        winGlow = 0.4;
      }
      (scene.background as THREE.Color | null) ??= new THREE.Color();
      (scene.background as THREE.Color).lerp(sky, dt * 2);
      scene.fog!.color.copy(scene.background as THREE.Color);
      sun.intensity += (lightI - sun.intensity) * dt * 2;
      for (const m of windowMats) {
        m.emissiveIntensity += (winGlow - m.emissiveIntensity) * dt * 2;
      }
    },
  };
}
