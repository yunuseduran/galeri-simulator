import * as THREE from "three";
import { CAR_COLORS } from "./layout";
import { fitModel, type ModelKey, type ModelLibrary } from "./models";

// Araba ve insan: hazır model, yüklenemediyse basit şekil

const CARS: ModelKey[] = ["car-sedan", "car-suv", "car-hatchback", "car-sport", "car-taxi", "car-van", "car-luxury", "car-delivery"];
const PEOPLE: ModelKey[] = ["person-1", "person-2", "person-3"];
const SHIRTS = [0xd85a30, 0x3e6ec0, 0x1d9e75];

export function makeCar(lib: ModelLibrary | null, index: number): THREE.Group {
  const model = lib?.clone(CARS[index % CARS.length]);
  return model ? fitModel(model, { length: 1.9 }) : boxCar(CAR_COLORS[index % CAR_COLORS.length]);
}

export function makePerson(lib: ModelLibrary | null, index: number): THREE.Group {
  const model = lib?.clone(PEOPLE[index % PEOPLE.length]);
  if (!model) return boxPerson(SHIRTS[index % SHIRTS.length]);
  const fitted = fitModel(model, { height: 1 });
  const facing = new THREE.Group().add(fitted);
  fitted.rotation.y = Math.PI / 2; // model +z'ye bakar, oyun +x'i ileri sayar
  facing.userData.clips = model.children[0]?.userData.clips;
  return facing;
}

function boxCar(color: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.45, 0.85),
    new THREE.MeshLambertMaterial({ color })
  );
  body.position.y = 0.45;
  g.add(body);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.38, 0.75),
    new THREE.MeshLambertMaterial({ color: 0x9fc6e8 })
  );
  cabin.position.set(-0.1, 0.85, 0);
  g.add(cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x181818 });
  for (const [wx, wz] of [
    [-0.6, 0.45],
    [0.6, 0.45],
    [-0.6, -0.45],
    [0.6, -0.45],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.22, wz);
    g.add(w);
  }
  return g;
}

function boxPerson(color: number): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 0.7, 8),
    new THREE.MeshLambertMaterial({ color })
  );
  body.position.y = 0.35;
  g.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 10),
    new THREE.MeshLambertMaterial({ color: 0xe8b98a })
  );
  head.position.y = 0.85;
  g.add(head);
  return g;
}
