import * as THREE from "three";

// Basit şekil araba ve insan

export function makeCar(color: number): THREE.Group {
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

export function makePerson(color: number): THREE.Group {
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
