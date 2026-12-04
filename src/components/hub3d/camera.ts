import * as THREE from "three";
import { LOTS, type FlyTarget } from "./layout";

const OVERVIEW_POS = new THREE.Vector3(16, 15, 24);
const OVERVIEW_TGT = new THREE.Vector3(0, 0.5, 0);
// telefon (dikey): vitrin, tamirhane ve yol kadrajda
// dar ekranda iki parsel yan yana sığmadığı için kamera yol boyunca, çaprazdan bakar
const PORTRAIT_TGT = new THREE.Vector3(-5.5, 0.8, 5.5);
const PORTRAIT_OFFSET = new THREE.Vector3(0.624, 0.707, 0.332).setLength(39);

/** Kameranın uçacağı konum. Dikey ekranda (aspect < 1) bina kadraja sığsın diye uzaklaşır. */
export function cameraPreset(target: FlyTarget, aspect: number): { pos: THREE.Vector3; tgt: THREE.Vector3 } {
  if (target === "overview" && aspect < 1) {
    return { pos: PORTRAIT_TGT.clone().add(PORTRAIT_OFFSET), tgt: PORTRAIT_TGT.clone() };
  }
  const preset = basePreset(target);
  if (aspect < 1 && target !== "overview") {
    preset.pos.sub(preset.tgt).multiplyScalar(Math.min(2.2, 1 / Math.max(0.45, aspect))).add(preset.tgt);
  }
  return preset;
}

function basePreset(target: FlyTarget): { pos: THREE.Vector3; tgt: THREE.Vector3 } {
  if (target === "overview") return { pos: OVERVIEW_POS.clone(), tgt: OVERVIEW_TGT.clone() };
  if (target === "pazar") return { pos: new THREE.Vector3(12.5, 5.5, 16), tgt: new THREE.Vector3(17.5, 3.4, 8.6) };
  if (target === "lig") return { pos: new THREE.Vector3(11, 5, 2), tgt: new THREE.Vector3(17.5, 3.6, -4) };
  if (target === "ofis") return { pos: new THREE.Vector3(15.5, 5, 1), tgt: new THREE.Vector3(10.5, 1.4, -5.5) };
  if (target === "avukat") return { pos: new THREE.Vector3(13, 5, 9), tgt: new THREE.Vector3(17.5, 1.4, 2.5) };
  if (target === "borsa") return { pos: new THREE.Vector3(-3, 6, 4), tgt: new THREE.Vector3(-3, 3, -11) };
  if (target === "ihracat") return { pos: new THREE.Vector3(6, 6, 4), tgt: new THREE.Vector3(6, 1.5, -11) };
  if (target === "musteri") return { pos: new THREE.Vector3(-6, 4, 16), tgt: new THREE.Vector3(-11, 0.8, 8.5) };
  const [x, z, w] = LOTS[target];
  return {
    pos: new THREE.Vector3(x + Math.max(6, w * 0.7), 6.5, z + 10),
    tgt: new THREE.Vector3(x, 1.4, z),
  };
}
