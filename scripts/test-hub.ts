/** 3D şehir saf fonksiyon testleri. Çalıştırma: npm run test:hub */
import * as THREE from "three";
import { cameraPreset } from "../src/components/hub3d/camera";
import { createQualityGovernor, shouldRender } from "../src/components/hub3d/render-policy";
import { createLighting, markShadows } from "../src/components/hub3d/environment";

function assert(cond: unknown, msg: string): void {
  if (!cond) {
    console.error("✗ " + msg);
    process.exitCode = 1;
  } else console.log("✓ " + msg);
}

// ---- kamera ----
const wide = cameraPreset("overview", 1.6);
assert(
  wide.pos.equals(new THREE.Vector3(16, 15, 24)) && wide.tgt.equals(new THREE.Vector3(0, 0.5, 0)),
  "yatay genel görünüm değişmedi"
);
const lot = cameraPreset("atolye", 1.6);
assert(
  lot.pos.equals(new THREE.Vector3(2.5, 6.5, 13)) && lot.tgt.equals(new THREE.Vector3(-3.5, 1.4, 3)),
  "atölye yakın planı"
);
const tall = cameraPreset("atolye", 0.5);
assert(
  Math.abs(tall.pos.distanceTo(tall.tgt) / lot.pos.distanceTo(lot.tgt) - 2) < 1e-6,
  "dikey ekranda 2 kat uzak"
);

// ---- çizim durdurma ve kalite ----
assert(shouldRender({ panelOpen: false, flying: false, hidden: false }), "açık sahne çizilir");
assert(!shouldRender({ panelOpen: true, flying: false, hidden: false }), "panel açıkken durur");
assert(shouldRender({ panelOpen: true, flying: true, hidden: false }), "uçuş bitene kadar sürer");
assert(!shouldRender({ panelOpen: false, flying: true, hidden: true }), "gizli sekmede durur");
const g = createQualityGovernor();
const run = (ms: number, n: number) => {
  let q = g.sample(ms);
  for (let i = 1; i < n; i++) q = g.sample(ms);
  return q;
};
assert(run(16, 600) === 0, "hızlı cihazda kalite düşmez");
assert(run(50, 120) === 1, "yavaşsa bir kademe düşer");
assert(run(50, 120) === 2, "sonra ikinci kademe");
assert(run(16, 600) === 2, "geri çıkmaz");
const h = createQualityGovernor();
for (let i = 0; i < 500; i++) h.sample(1000);
assert(h.sample(16) === 0, "arka plandan dönüş kaliteyi düşürmez");

// ---- ışık ve gölge ----
const litScene = new THREE.Scene();
litScene.fog = new THREE.Fog(0x000000, 45, 90);
const lighting = createLighting(litScene);
const sun = litScene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
lighting.applyQuality(0);
assert(sun.castShadow, "kalite 0: güneş gölge düşürür");
const sc = sun.shadow.camera;
assert(sc.left <= -22 && sc.right >= 22 && sc.top >= 18 && sc.bottom <= -18 && sc.far >= 70, "gölge kamerası parseli kapsar");
assert(sun.shadow.mapSize.x === 1024, "gölge haritası 1024");
lighting.applyQuality(1);
assert(!sun.castShadow, "kalite 1: gölge kapalı");
for (let i = 0; i < 200; i++) lighting.update(8, 0.05);
const dayI = sun.intensity;
for (let i = 0; i < 200; i++) lighting.update(17, 0.05);
const eveI = sun.intensity;
for (let i = 0; i < 200; i++) lighting.update(21, 0.05);
assert(dayI > eveI && eveI > sun.intensity, "gündüz > akşam > gece ışığı");
assert((litScene.background as THREE.Color).getHex() === 0x0c1030, "gece gökyüzü rengi");
const solid = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
const glass = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ transparent: true }));
const group = new THREE.Group().add(solid, glass);
markShadows(group);
assert(solid.castShadow && solid.receiveShadow && !glass.castShadow, "katı yüzey gölge düşürür, cam düşürmez");
