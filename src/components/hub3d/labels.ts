import * as THREE from "three";

/** Tabela metni: emojiler cihazdan cihaza değiştiği (bazen boş kutu çıktığı) için atılır */
export function labelText(text: string): string {
  return text.replace(/(?!★)[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();
}

function spriteFrom(canvas: HTMLCanvasElement, width: number, height: number): THREE.Sprite {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  sprite.scale.set(width, height, 1);
  return sprite;
}

/** Yuvarlak koyu zeminli yazı tabelası */
export function makeLabel(text: string, scale = 1): THREE.Sprite {
  const label = labelText(text);
  const font = "bold 50px 'Segoe UI', Roboto, sans-serif";
  const canvas = document.createElement("canvas");
  let c = canvas.getContext("2d")!;
  c.font = font;
  canvas.width = Math.ceil(c.measureText(label).width) + 64;
  canvas.height = 92;
  c = canvas.getContext("2d")!;
  const w = canvas.width - 4;
  const h = canvas.height - 4;
  const r = h / 2;
  c.beginPath();
  c.moveTo(2 + r, 2);
  c.arcTo(2 + w, 2, 2 + w, 2 + h, r);
  c.arcTo(2 + w, 2 + h, 2, 2 + h, r);
  c.arcTo(2, 2 + h, 2, 2, r);
  c.arcTo(2, 2, 2 + w, 2, r);
  c.closePath();
  c.fillStyle = "rgba(14, 20, 34, 0.84)";
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = "rgba(245, 165, 36, 0.85)";
  c.stroke();
  c.font = font;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#ffffff";
  c.fillText(label, canvas.width / 2, canvas.height / 2 + 2);
  const worldH = 0.95 * scale;
  return spriteFrom(canvas, (worldH * canvas.width) / canvas.height, worldH);
}

/** Efekt simgeleri (çekiç, toz, bulut) */
export function makeEmojiSprite(text: string, scale = 1): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  c.font = "bold 52px 'Segoe UI', sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#ffffff";
  c.fillText(text, 256, 64);
  return spriteFrom(canvas, 6.4 * scale, 1.6 * scale);
}
