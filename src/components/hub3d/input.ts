import * as THREE from "three";
import type { Clickable } from "./layout";

/** Üzerine gelince büyütme ve tıklama / dokunma seçimi. Dönen fonksiyon dinleyicileri kaldırır. */
export function attachInput(
  element: HTMLElement,
  camera: THREE.Camera,
  clickables: Clickable[],
  onPick: (hit: Clickable["hit"]) => void
): () => void {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let hovered: Clickable | null = null;
  let downPos: { x: number; y: number } | null = null;

  function pickAt(clientX: number, clientY: number) {
    const rect = element.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    for (const c of clickables) {
      if (!c.obj.visible) continue;
      if (raycaster.intersectObject(c.obj, true).length > 0) return c;
    }
    return null;
  }

  function onMove(e: PointerEvent) {
    const hit = pickAt(e.clientX, e.clientY);
    if (hit !== hovered) {
      if (hovered) hovered.obj.scale.setScalar(1);
      hovered = hit;
      if (hovered) hovered.obj.scale.setScalar(1.05);
      element.style.cursor = hit ? "pointer" : "grab";
    }
  }
  function onDown(e: PointerEvent) {
    downPos = { x: e.clientX, y: e.clientY };
  }
  function onUp(e: PointerEvent) {
    if (!downPos) return;
    const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (moved > 8) return; // sürükleme, tıklama değil
    const hit = pickAt(e.clientX, e.clientY);
    if (hit) {
      onPick(hit.hit);
    }
  }
  element.addEventListener("pointermove", onMove);
  element.addEventListener("pointerdown", onDown);
  element.addEventListener("pointerup", onUp);

  return () => {
    element.removeEventListener("pointermove", onMove);
    element.removeEventListener("pointerdown", onDown);
    element.removeEventListener("pointerup", onUp);
  };
}
