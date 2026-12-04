/** 3D şehir saf fonksiyon testleri. Çalıştırma: npm run test:hub */
import * as THREE from "three";
import { cameraPreset } from "../src/components/hub3d/camera";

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
