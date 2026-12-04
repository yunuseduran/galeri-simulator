import * as THREE from "three";

export function makeLabelSprite(text: string, scale = 1): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.font = "bold 52px 'Segoe UI', sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.shadowColor = "rgba(0,0,0,0.85)";
  c.shadowBlur = 10;
  c.fillStyle = "#ffffff";
  c.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  sprite.scale.set(6.4 * scale, 1.6 * scale, 1);
  return sprite;
}
