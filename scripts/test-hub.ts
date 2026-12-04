/** 3D şehir saf fonksiyon testleri. Çalıştırma: npm run test:hub */
import * as fs from "node:fs";
import * as path from "node:path";
import * as THREE from "three";
import { cameraPreset } from "../src/components/hub3d/camera";
import { createQualityGovernor, shouldRender } from "../src/components/hub3d/render-policy";
import { facilitySignature } from "../src/components/hub3d/buildings";
import { labelText } from "../src/components/hub3d/labels";
import { fitInside, scatter } from "../src/components/hub3d/props";
import { newGameState } from "../src/game/state";
import { compactMoney } from "../src/components/compactMoney";
import { steerFromTilt, tiltDegrees } from "../src/components/drive/tilt";
import { nudgePrice } from "../src/components/priceNudge";
import { makeCar, makePerson } from "../src/components/hub3d/fallbacks";
import { fitModel, loadModels, MODEL_FILES } from "../src/components/hub3d/models";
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
g.reset();
assert(run(100, 60) === 0 && run(16, 360) === 0, "sıfırlamadan sonraki ilk 60 kare sayılmaz");
g.reset();
run(16, 60);
assert(run(50, 120) === 0, "tek yavaş pencere kaliteyi düşürmez");
assert(run(16, 120) === 0 && run(50, 120) === 0, "aralıklı takılma birikmez");
assert(run(50, 120) === 1, "art arda iki yavaş pencere bir kademe düşürür");
assert(run(50, 240) === 2, "sonra ikinci kademe");
assert(run(16, 600) === 2, "geri çıkmaz");
const h = createQualityGovernor();
for (let i = 0; i < 800; i++) h.sample(1000);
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

// ---- dikey ekran genel görünümü ----
const pv = cameraPreset("overview", 0.46);
const pcam = new THREE.PerspectiveCamera(45, 0.46, 0.1, 200);
pcam.position.copy(pv.pos);
pcam.lookAt(pv.tgt);
pcam.updateMatrixWorld();
for (const [x, y, z] of [[-13, 1.5, 2.5], [-3.5, 1.5, 3], [-8, 0, 12]]) {
  const v = new THREE.Vector3(x, y, z).project(pcam);
  assert(Math.abs(v.x) <= 0.95 && Math.abs(v.y) <= 0.65 && v.z < 1, `dikey kadrajda ${x},${z}`);
}
assert(pv.pos.distanceTo(pv.tgt) <= 46, "kontrol uzaklık sınırı içinde");
// vitrin ve tamirhane parselleri bütünüyle kadrajda
const corners: [number, number, number][] = [];
for (const [cx, cz, w, d, ht] of [[-13, 2.5, 9, 6, 3], [-3.5, 3, 6, 5, 0.1]]) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, ht]) corners.push([cx + (sx * w) / 2, y, cz + (sz * d) / 2]);
}
const worst = corners.reduce((m, c) => {
  const v = new THREE.Vector3(...c).project(pcam);
  return Math.max(m, Math.abs(v.x), Math.abs(v.y) / 0.67);
}, 0);
assert(worst <= 1, `dikey kadrajda parsel köşeleri (en uç ${worst.toFixed(2)})`);

// ---- model dosyaları ----
const MODELS = path.join(process.cwd(), "public", "models");
const walk = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
assert(fs.existsSync(path.join(MODELS, "LICENSES.md")), "lisans dosyası var");
if (fs.existsSync(path.join(MODELS, "LICENSES.md"))) {
  const lic = fs.readFileSync(path.join(MODELS, "LICENSES.md"), "utf8");
  const kits = fs.readdirSync(MODELS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  assert(kits.length > 0 && kits.every((k) => lic.includes(k)) && lic.includes("CC0"), "her paket lisans dosyasında, CC0");
  const files = walk(MODELS);
  const total = files.reduce((n, f) => n + fs.statSync(f).size, 0);
  assert(total < 5 * 1024 * 1024, `modeller 5 MB altında (${(total / 1048576).toFixed(2)} MB)`);
  const glbs = files.filter((f) => f.endsWith(".glb"));
  const broken: string[] = [];
  for (const f of glbs) {
    const b = fs.readFileSync(f);
    if (b.toString("ascii", 0, 4) !== "glTF") {
      broken.push(f);
      continue;
    }
    const json = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
    for (const r of [...(json.images ?? []), ...(json.buffers ?? [])]) {
      if (r.uri && !r.uri.startsWith("data:") && !fs.existsSync(path.join(path.dirname(f), decodeURIComponent(r.uri)))) broken.push(`${f} -> ${r.uri}`);
    }
  }
  assert(glbs.length > 0 && broken.length === 0, `${glbs.length} GLB geçerli, dış dosyaları yerinde ${broken.join(", ")}`);
}

// ---- tabela, yerleşim, bina yenileme ----
assert(labelText("🅿️ Otopark ★★") === "Otopark ★★" && labelText("🛞 Yedek Parça") === "Yedek Parça", "tabelada emoji yok, yıldız kalır");
assert(labelText("⚖️ Avukat") === "Avukat" && labelText("+₺") === "+₺", "işaretler korunur");
const placed = new THREE.Box3().setFromObject(fitInside(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4)), 5, 4, 10));
const ps = placed.getSize(new THREE.Vector3());
assert(ps.x <= 5 + 1e-6 && ps.z <= 4 + 1e-6 && Math.abs(ps.z - 4) < 1e-6 && Math.abs(placed.min.y) < 1e-6, "yapı parsel içinde, dönmeden");
const instances = scatter(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshLambertMaterial()), 1, [
  { x: 1, z: 2 },
  { x: -4, z: 3, turn: 1 },
]);
const inst = instances.children[0] as THREE.InstancedMesh;
assert(inst.isInstancedMesh && inst.count === 2, "tekrarlanan nesne tek InstancedMesh");
const spread = new THREE.Box3().setFromObject(instances);
assert(Math.abs(spread.min.y) < 1e-6 && Math.abs(spread.max.y - 1) < 1e-6 && spread.min.x < -4 && spread.max.x > 1, "örnekler yerinde ve istenen boyda");
const gs = newGameState("T", "Test", 34, "normal");
const one = { ...gs, inventory: [{} as never] };
assert(facilitySignature(gs, "showroom") !== facilitySignature(one, "showroom"), "envanter değişince vitrin yenilenir");
assert(facilitySignature(gs, "atolye") === facilitySignature(one, "atolye"), "envanter tamirhaneyi yenilemez");

// ---- model yükleyici ----
const missing = Object.values(MODEL_FILES).filter((f) => !fs.existsSync(path.join(MODELS, f)));
assert(missing.length === 0, `listedeki her model diskte ${missing.join(", ")}`);
const box = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), new THREE.MeshLambertMaterial());
box.position.set(3, 5, -2);
const fitted = new THREE.Box3().setFromObject(fitModel(box, { length: 1.9 }));
const size = fitted.getSize(new THREE.Vector3());
const mid = fitted.getCenter(new THREE.Vector3());
assert(Math.abs(size.x - 1.9) < 1e-6 && size.x > size.z, "uzun eksen x, uzunluk 1.9");
assert(Math.abs(fitted.min.y) < 1e-6 && Math.abs(mid.x) < 1e-6 && Math.abs(mid.z) < 1e-6, "taban yerde, merkezde");
const tallBox = new THREE.Box3().setFromObject(fitModel(new THREE.Mesh(new THREE.BoxGeometry(1, 4, 2)), { height: 1 }));
assert(Math.abs(tallBox.getSize(new THREE.Vector3()).y - 1) < 1e-6, "boy verilince yükseklik 1");
assert(makeCar(null, 0).children.length > 0 && makePerson(null, 1).children.length > 0, "model yokken basit şekil");

async function loaderTests() {
  const warn = console.warn;
  console.warn = () => {}; // beklenen "yüklenemedi" uyarıları
  const broken = await loadModels(() => Promise.reject(new Error("yok")));
  assert(broken.clone("car-sedan") === null, "hiçbir model yüklenmezse yükleyici yine çözülür");
  const partial = await loadModels((url) =>
    url.includes("sedan.glb") ? Promise.reject(new Error("bozuk")) : Promise.resolve(new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 2))))
  );
  assert(partial.clone("car-sedan") === null && partial.clone("car-suv") !== null, "tek bozuk model yalnızca kendini düşürür");
  assert(makeCar(partial, 0).children.length > 0, "bozuk modelin yerine basit şekil");
  partial.dispose();

  // doku ve malzeme paylaşımı, tek parça arabalar
  const part = (x: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
    m.position.x = x;
    return m;
  };
  const shared = await loadModels(() => Promise.resolve(new THREE.Group().add(part(0), part(3))));
  const meshes = (key: Parameters<typeof shared.clone>[0]) => {
    const out: THREE.Mesh[] = [];
    shared.clone(key)!.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o as THREE.Mesh));
    return out;
  };
  const matOf = (key: Parameters<typeof shared.clone>[0]) => meshes(key)[0].material as THREE.MeshLambertMaterial;
  assert(matOf("shop-small").isMeshLambertMaterial, "modeller hafif malzemeyle çizilir");
  assert(matOf("shop-small") === matOf("office") && matOf("shop-small").map === matOf("law").map, "aynı paket tek doku ve malzeme kullanır");
  assert(matOf("shop-small").map !== matOf("garage").map, "farklı paketin dokusu ayrı");
  const carMeshes = meshes("car-sedan");
  const carBox = new THREE.Box3().setFromObject(shared.clone("car-sedan")!);
  assert(carMeshes.length === 1 && Math.abs(carBox.min.x + 0.5) < 1e-6 && Math.abs(carBox.max.x - 3.5) < 1e-6, "araba tek parçaya birleşir, ölçüsü korunur");
  assert(meshes("shop-small").length === 2, "binalar birleştirilmez");
  shared.dispose();

  assert(compactMoney(1500000) === "1.500.000 ₺", "10 milyonun altı tam yazılır");
  assert(compactMoney(12540000) === "12,5 Mn ₺" && compactMoney(3600000000000) === "3,6 Tn ₺", "büyük para kısaltılır");
  assert(compactMoney(2400000000) === "2,4 Mr ₺" && compactMoney(-15000000) === "-15 Mn ₺", "milyar ve eksi");
  console.warn = warn;
}
void loaderTests();

// açılışta ışık saatin değerine hemen oturur (geçiş yalnızca oyun sırasında)
const fresh = new THREE.Scene();
const l2 = createLighting(fresh);
l2.update(21, 0.016);
const s2 = fresh.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
assert(s2.intensity < 0.5 && (fresh.background as THREE.Color).getHex() === 0x0c1030, "gece açılan oyun gece başlar");

// ---- pazarlık yüzde tuşları ----
assert(nudgePrice(1_000_000, 5) === 1_050_000 && nudgePrice(1_000_000, -20) === 800_000, "yüzde uygulanır");
assert(nudgePrice(123_456, 1) === 125_000, "1.000 ₺'ye yuvarlanır");
assert(nudgePrice(0, 10) === 0 && nudgePrice(0, -10) === 0, "boş kutu boş kalır");
assert(nudgePrice(2_000, -20) === 1_000, "1.000 ₺'nin altına inmez");
assert(nudgePrice(10_300, 1) === 11_000 && nudgePrice(10_700, -1) === 10_000, "yuvarlama yönü ters çevirmez");

// ---- eğimle direksiyon ----
assert(steerFromTilt(2, 0) === 0 && steerFromTilt(-2.9, 0) === 0, "ölü bölge");
assert(steerFromTilt(25, 0) === 1 && steerFromTilt(-40, 0) === -1, "tam dönüş ve sınır");
assert(Math.abs(steerFromTilt(14, 0) - 0.5) < 1e-9, "ölü bölgeden sonra doğrusal");
assert(steerFromTilt(30, 10) === steerFromTilt(20, 0), "başlangıç eğimi sıfır sayılır");
const near = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 0.05;
assert(near(tiltDegrees({ beta: 0, gamma: 12 }, 0), 12) && near(tiltDegrees({ beta: 5, gamma: 99 }, 90), 5), "düz tutuşta dikey gamma, yatay beta");
assert(near(tiltDegrees({ beta: 0, gamma: 12 }, 180), -12) && near(tiltDegrees({ beta: 5, gamma: 0 }, 270), -5), "ters yönler");
assert(near(tiltDegrees({ beta: 70, gamma: 24 }, 0), 8), "dikey tutuşta gerçek yatış ölçülür (70° tutuş, 24° gamma = 8°)");
assert(near(tiltDegrees({ beta: 170, gamma: 0 }, 90), 10), "yatayda ekran aşağı bakınca sıçramaz");
assert(steerFromTilt(60, 0) === 0 && steerFromTilt(-50, 0) === 0, "45°'den büyük sapma (telefon döndürülüyor) direksiyonu sıfırlar");
assert(tiltDegrees({ beta: null, gamma: null }, 0) === null, "sensör yoksa null");
