/** 3D şehir saf fonksiyon testleri. Çalıştırma: npm run test:hub */
import * as THREE from "three";
import { cameraPreset } from "../src/components/hub3d/camera";
import { createQualityGovernor, shouldRender } from "../src/components/hub3d/render-policy";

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
