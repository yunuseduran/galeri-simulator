import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { FacilityKey } from "../game/facilities";
import { useGame } from "../game/state";
import { sfx } from "../game/sound";
import { createActors } from "./hub3d/actors";
import { createFacilities } from "./hub3d/buildings";
import { createLandmarks } from "./hub3d/landmarks";
import { cameraPreset } from "./hub3d/camera";
import { createEnvironment } from "./hub3d/environment";
import { attachInput } from "./hub3d/input";
import type { Clickable, FlyTarget, PanelKey } from "./hub3d/layout";
import { loadModels, type ModelLibrary } from "./hub3d/models";
import { createQualityGovernor, shouldRender, type Quality } from "./hub3d/render-policy";

// 3D oyun dünyası: galeri kompleksi, sürükleyerek döndürülür, binalara tıklanır.
// Oyun durumuna canlı bağlıdır: seviyeler bina boyutunu, saat gökyüzünü,
// işler kıvılcımları, müşteriler yayaları belirler.

export type { FlyTarget, PanelKey } from "./hub3d/layout";

export interface Hub3DHandle {
  flyTo: (target: FlyTarget) => void;
}

interface Hub3DProps {
  onOpen: (panel: PanelKey, facility?: FacilityKey) => void;
  /** Üstte bir ekran açık: kamera uçuşu bitince çizim durur */
  paused: boolean;
}

export const Hub3D = forwardRef<Hub3DHandle, Hub3DProps>(function Hub3D({ onOpen, paused }, ref) {
  const { state } = useGame();
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef(state);
  gameRef.current = state;
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const [loading, setLoading] = useState(true);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const flyRef = useRef<(t: FlyTarget) => void>(() => {});

  useImperativeHandle(ref, () => ({ flyTo: (t) => flyRef.current(t) }), []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // ---- temel kurulum ----
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0f1420, 70, 140);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    camera.position.set(16, 15, 24);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.5, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 5;
    controls.maxDistance = 46;
    controls.maxPolarAngle = 1.32;
    controls.minPolarAngle = 0.35;

    // kamera uçuşu (bir binaya odaklan / genel görünüme dön)
    let tween: {
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      fromTgt: THREE.Vector3;
      toTgt: THREE.Vector3;
      t: number;
      dur: number;
    } | null = null;
    let lastTarget: FlyTarget = "overview";
    flyRef.current = (target: FlyTarget) => {
      lastTarget = target;
      const preset = cameraPreset(target, camera.aspect);
      tween = {
        fromPos: camera.position.clone(),
        toPos: preset.pos,
        fromTgt: controls.target.clone(),
        toTgt: preset.tgt,
        t: 0,
        dur: 0.9,
      };
      controls.enabled = false;
    };

    /** Genel görünümü ekranın yönüne göre yerleştirir */
    function placeOverview() {
      const preset = cameraPreset("overview", camera.aspect);
      camera.position.copy(preset.pos);
      controls.target.copy(preset.tgt);
      controls.update();
    }

    function resize() {
      const w = container!.clientWidth;
      const h = container!.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    placeOverview();
    // boyut değişince tuval silinir; çizim durmuş olsa da bir kare çiz
    const ro = new ResizeObserver(() => {
      const wasPortrait = camera.aspect < 1;
      resize();
      if (lastTarget === "overview" && !tween && wasPortrait !== camera.aspect < 1) placeOverview();
      renderer.render(scene, camera);
    });
    ro.observe(container);

    const environment = createEnvironment(scene);
    const clickables: Clickable[] = [];
    const facilities = createFacilities(scene, () => gameRef.current, clickables);
    const landmarks = createLandmarks(scene, clickables);
    const actors = createActors(scene, clickables);
    const detachInput = attachInput(renderer.domElement, camera, clickables, (hit) => {
      sfx.click();
      onOpenRef.current(hit.panel, hit.facility);
    });

    const governor = createQualityGovernor();

    // modeller gelince basit şekillerin yerini alır
    let disposed = false;
    let models: ModelLibrary | null = null;
    void loadModels().then((lib) => {
      if (disposed) return lib.dispose();
      models = lib;
      environment.setModels(lib);
      facilities.setModels(lib);
      landmarks.setModels(lib);
      actors.setModels(lib);
      setLoading(false);
      governor.reset(); // yükleme kareleri ölçüme girmez
      renderer.render(scene, camera);
    });

    // ---- döngü ----
    const clock = new THREE.Clock();
    let statMs = 16;
    let quality: Quality = 0;

    function applyQuality(q: Quality) {
      quality = q;
      renderer.shadowMap.enabled = q === 0;
      environment.applyQuality(q);
      renderer.setPixelRatio(q === 2 ? 1 : Math.min(2, window.devicePixelRatio));
      scene.traverse((o) => {
        const material = (o as THREE.Mesh).material;
        for (const m of Array.isArray(material) ? material : material ? [material] : []) m.needsUpdate = true;
      });
      resize();
    }

    const onVisibility = () => governor.reset();
    document.addEventListener("visibilitychange", onVisibility);

    renderer.setAnimationLoop(() => {
      const raw = clock.getDelta();
      const dt = Math.min(0.05, raw);
      const t = clock.elapsedTime;
      const g = gameRef.current;
      // saat her karede tüketilir: durup devam edince sahne sıçramaz
      if (!shouldRender({ panelOpen: pausedRef.current, flying: tween !== null, hidden: document.hidden })) return;
      // ekran açılırken oluşan takılma ekran kartının yavaşlığı sayılmaz
      if (pausedRef.current) governor.reset();
      else {
        const nextQuality = governor.sample(raw * 1000);
        if (nextQuality !== quality) applyQuality(nextQuality);
      }

      facilities.update(dt);
      environment.update(g.hour, dt, facilities.windowMats);
      actors.update(g, dt, t);
      landmarks.update(t);

      // kamera uçuşu
      if (tween) {
        tween.t += dt;
        const p = Math.min(1, tween.t / tween.dur);
        const k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; // easeInOutCubic
        camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
        controls.target.lerpVectors(tween.fromTgt, tween.toTgt, k);
        if (p >= 1) {
          tween = null;
          controls.enabled = true;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      const win = window as unknown as { __hubFrames?: number; __hubCam?: number[]; __hubStats?: object };
      win.__hubFrames = (win.__hubFrames ?? 0) + 1;
      win.__hubCam = [camera.position.x, camera.position.y, camera.position.z, controls.target.x, controls.target.y, controls.target.z];
      statMs += (raw * 1000 - statMs) * 0.05;
      win.__hubStats = {
        frames: win.__hubFrames,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        avgMs: Math.round(statMs * 10) / 10,
        quality,
      };
    });

    return () => {
      renderer.setAnimationLoop(null);
      disposed = true;
      models?.dispose();
      detachInput();
      document.removeEventListener("visibilitychange", onVisibility);
      controls.dispose();
      ro.disconnect();
      renderer.dispose();
      container.removeChild(renderer.domElement);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose?.();
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        className="hub3d"
        aria-label="3D galeri dünyası — binalara tıklayın, sürükleyerek döndürün"
      />
      {loading && <div className="hub-loading">Şehir yükleniyor…</div>}
    </>
  );
});
