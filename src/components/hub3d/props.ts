import * as THREE from "three";
import type { ModelKey, ModelLibrary } from "./models";

/** Yapıyı döndürmeden w × d parseline (ve en çok maxH yüksekliğe) sığdırır; taban y=0, merkezde */
export function fitInside(obj: THREE.Object3D, w: number, d: number, maxH: number): THREE.Group {
  const inner = new THREE.Group().add(obj);
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const k = Math.min(w / size.x, d / size.z, maxH / size.y);
  inner.scale.setScalar(k);
  inner.position.set(-center.x * k, -box.min.y * k, -center.z * k);
  return new THREE.Group().add(inner);
}

/** Hazır model; yüklenemediyse aynı ölçüde düz renkli kutu bina */
export function block(lib: ModelLibrary | null, key: ModelKey, w: number, d: number, maxH: number, color: number): THREE.Group {
  const model = lib?.clone(key);
  if (model) return fitInside(model, w, d, maxH);
  const h = Math.min(maxH, 2.6);
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, h, d * 0.9), new THREE.MeshLambertMaterial({ color: 0x8b99b8 }));
  body.position.y = h / 2;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, 0.25, d * 0.95), new THREE.MeshLambertMaterial({ color }));
  roof.position.y = h + 0.12;
  return g.add(body, roof);
}

export function heightOf(obj: THREE.Object3D): number {
  obj.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(obj).max.y;
}

export interface Spot {
  x: number;
  z: number;
  turn?: number;
}

/** Aynı modeli çok yere koyar: parça başına tek InstancedMesh (az çizim çağrısı) */
export function scatter(model: THREE.Object3D, height: number, spots: Spot[]): THREE.Group {
  const unit = fitInside(model, 1e6, 1e6, height);
  unit.updateMatrixWorld(true);
  const out = new THREE.Group();
  unit.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const instanced = new THREE.InstancedMesh(mesh.geometry, mesh.material, spots.length);
    const place = new THREE.Matrix4();
    spots.forEach((s, i) => {
      place.makeRotationY(s.turn ?? 0).setPosition(s.x, 0, s.z);
      instanced.setMatrixAt(i, place.multiply(mesh.matrixWorld));
    });
    instanced.computeBoundingSphere();
    instanced.computeBoundingBox();
    out.add(instanced);
  });
  return out;
}
