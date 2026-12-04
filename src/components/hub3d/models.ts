import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

// Hazır CC0 modeller (public/models, kaynak: LICENSES.md)

const car = (n: string) => `car-kit/${n}.glb`;
const person = (n: string) => `mini-characters/${n}.glb`;
const commercial = (n: string) => `city-kit-commercial/${n}.glb`;
const industrial = (n: string) => `city-kit-industrial/${n}.glb`;
const suburban = (n: string) => `city-kit-suburban/${n}.glb`;
const roads = (n: string) => `city-kit-roads/${n}.glb`;

export const MODEL_FILES = {
  "car-sedan": car("sedan"),
  "car-hatchback": car("hatchback-sports"),
  "car-suv": car("suv"),
  "car-sport": car("sedan-sports"),
  "car-van": car("van"),
  "car-taxi": car("taxi"),
  "car-luxury": car("suv-luxury"),
  "car-delivery": car("delivery"),
  "person-1": person("character-male-a"),
  "person-2": person("character-female-b"),
  "person-3": person("character-male-d"),
  "shop-small": commercial("building-c"),
  "shop-corner": commercial("building-d"),
  "shop-low": commercial("building-e"),
  "shop-wide": commercial("building-k"),
  "office": commercial("building-a"),
  "law": commercial("building-f"),
  "tower": commercial("building-skyscraper-b"),
  "parasol": commercial("detail-parasol-a"),
  "far-1": commercial("low-detail-building-a"),
  "far-2": commercial("low-detail-building-c"),
  "far-3": commercial("low-detail-building-e"),
  "far-4": commercial("low-detail-building-wide-a"),
  "garage": industrial("building-i"),
  "parts": industrial("building-h"),
  "wash": industrial("building-s"),
  "hangar": industrial("building-j"),
  "container-a": industrial("shipping-container-a"),
  "container-b": industrial("shipping-container-b"),
  "container-c": industrial("shipping-container-c"),
  "tree-large": suburban("tree-large"),
  "tree-small": suburban("tree-small"),
  "fence": suburban("fence"),
  "planter": suburban("planter"),
  "lamp": roads("light-square"),
  "cone": roads("construction-cone"),
} as const;

export type ModelKey = keyof typeof MODEL_FILES;

export interface ModelLibrary {
  /** Yüklenemeyen model için null */
  clone(key: ModelKey): THREE.Group | null;
  dispose(): void;
}

const BASE: string = import.meta.env?.BASE_URL ?? "/";

function gltfLoad(): (url: string) => Promise<THREE.Object3D> {
  const loader = new GLTFLoader();
  return async (url) => {
    const gltf = await loader.loadAsync(url);
    gltf.scene.userData.clips = gltf.animations;
    return gltf.scene;
  };
}

/** Tüm modelleri bir kez yükler. Hiçbir zaman reddetmez; eksikler basit şekille gösterilir. */
export async function loadModels(load: (url: string) => Promise<THREE.Object3D> = gltfLoad()): Promise<ModelLibrary> {
  const originals = new Map<ModelKey, THREE.Object3D>();
  await Promise.all(
    (Object.keys(MODEL_FILES) as ModelKey[]).map(async (key) => {
      try {
        originals.set(key, await load(`${BASE}models/${MODEL_FILES[key]}`));
      } catch (e) {
        console.warn(`Model yüklenemedi: ${MODEL_FILES[key]}`, e);
      }
    })
  );
  return {
    clone(key) {
      const original = originals.get(key);
      if (!original) return null;
      const copy = cloneSkinned(original);
      copy.userData = { clips: original.userData.clips };
      return new THREE.Group().add(copy);
    },
    dispose() {
      for (const o of originals.values()) {
        o.traverse((n) => {
          const mesh = n as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry.dispose();
          for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            (m as THREE.MeshStandardMaterial).map?.dispose();
            m.dispose();
          }
        });
      }
      originals.clear();
    },
  };
}

/**
 * Modeli oyun ölçeğine getirir: taban y=0, x/z merkezde.
 * `length` verilirse uzun eksen x'e çevrilir (arabalar +x'e bakar).
 */
export function fitModel(obj: THREE.Object3D, size: { length?: number; height?: number }): THREE.Group {
  const turn = new THREE.Group().add(obj);
  const measure = () => {
    turn.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(turn);
  };
  let box = measure();
  let dim = box.getSize(new THREE.Vector3());
  if (size.length !== undefined && dim.z > dim.x) {
    turn.rotation.y = Math.PI / 2;
    box = measure();
    dim = box.getSize(new THREE.Vector3());
  }
  const k = size.length !== undefined ? size.length / dim.x : size.height !== undefined ? size.height / dim.y : 1;
  const scaled = new THREE.Group().add(turn);
  scaled.scale.setScalar(k);
  const center = box.getCenter(new THREE.Vector3());
  scaled.position.set(-center.x * k, -box.min.y * k, -center.z * k);
  const root = new THREE.Group().add(scaled);
  root.userData.clips = obj.userData.clips ?? obj.children[0]?.userData.clips;
  return root;
}
