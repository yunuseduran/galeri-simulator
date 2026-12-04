import * as THREE from "three";
import { markShadows } from "./environment";
import { makeLabel } from "./labels";
import type { Clickable, PanelKey } from "./layout";
import type { ModelKey, ModelLibrary } from "./models";
import { block, heightOf } from "./props";

/** Sabit yapılar: pano (Pazar), bayrak (Lig), ofis, avukat, borsa, ihracat */
export function createLandmarks(scene: THREE.Scene, clickables: Clickable[]) {
  const builders: { group: THREE.Group; build: (lib: ModelLibrary | null) => void }[] = [];

  function landmark(x: number, z: number, panel: PanelKey, title: string, build: (g: THREE.Group, lib: ModelLibrary | null) => number) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const fill = (lib: ModelLibrary | null) => {
      group.clear();
      const top = build(group, lib);
      const label = makeLabel(title, 0.9);
      label.position.set(0, top + 0.9, 0);
      group.add(label);
      markShadows(group);
    };
    fill(null);
    builders.push({ group, build: fill });
    scene.add(group);
    clickables.push({ obj: group, hit: { panel, label: title } });
  }

  const solid = (g: THREE.Group, geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };

  const house = (g: THREE.Group, lib: ModelLibrary | null, key: ModelKey, w: number, d: number, h: number, color: number) => {
    solid(g, new THREE.BoxGeometry(w + 0.5, 0.1, d + 0.5), 0xb9bec9, 0, 0.05, 0);
    solid(g, new THREE.BoxGeometry(w + 0.5, 0.12, 0.18), color, 0, 0.07, (d + 0.5) / 2);
    const b = block(lib, key, w, d, h, color);
    b.position.y = 0.1;
    g.add(b);
    return heightOf(b);
  };

  landmark(17.5, 8.6, "pazar", "İlanlar", (g) => {
    solid(g, new THREE.CylinderGeometry(0.15, 0.15, 3.4, 8), 0x4a5675, 0, 1.7, 0);
    solid(g, new THREE.BoxGeometry(3.8, 1.9, 0.2), 0xf5a524, 0, 4.1, 0);
    solid(g, new THREE.BoxGeometry(3.5, 1.6, 0.22), 0x151c2e, 0, 4.1, 0);
    return 4.3;
  });

  let cloth: THREE.Mesh | null = null;
  landmark(17.5, -4, "lig", "Lig", (g) => {
    solid(g, new THREE.CylinderGeometry(0.1, 0.1, 5, 8), 0xdfe4ee, 0, 2.5, 0);
    cloth = solid(g, new THREE.PlaneGeometry(2.2, 1.2), 0xf5a524, 1.15, 4.3, 0);
    return 5;
  });

  landmark(10.5, -5.5, "ofis", "Ofis", (g, lib) => house(g, lib, "office", 3.8, 3.4, 3.6, 0x3ecf8e));
  landmark(17.5, 2.5, "avukat", "Avukat", (g, lib) => house(g, lib, "law", 3.0, 2.8, 3.8, 0xb08d57));
  landmark(-3, -11, "borsa", "Borsa", (g, lib) => house(g, lib, "tower", 3.4, 3.4, 8, 0x3e6ec0));

  landmark(6, -11, "ihracat", "İhracat", (g, lib) => {
    const top = house(g, lib, "hangar", 4.6, 3, 3, 0xff8c5c);
    (["container-a", "container-b", "container-c"] as const).forEach((key, i) => {
      const box = block(lib, key, 0.9, 1.9, 1, [0xc0473e, 0x3e6ec0, 0x3ec06b][i]);
      box.position.set(-1.7 + i * 1.5, 0.1, 2.6);
      box.rotation.y = Math.PI / 2;
      g.add(box);
    });
    solid(g, new THREE.BoxGeometry(0.25, 4.5, 0.25), 0xff8c5c, 2.9, 2.25, 1);
    solid(g, new THREE.BoxGeometry(2, 0.2, 0.2), 0xff8c5c, 2, 4.4, 1);
    return Math.max(top, 4.2);
  });

  return {
    setModels(lib: ModelLibrary) {
      builders.forEach((b) => b.build(lib));
    },
    update(t: number) {
      // bayrak dalgalanır
      if (cloth) cloth.rotation.y = Math.sin(t * 3) * 0.25;
    },
  };
}
