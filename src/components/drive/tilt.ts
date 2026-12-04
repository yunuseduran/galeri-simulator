// Telefonu sağa-sola yatırarak direksiyon

const DEAD_ZONE = 3; // derece
const FULL_LOCK = 25; // derece
const IGNORE_ABOVE = 45; // bundan büyük sapma: telefon döndürülüyor, direksiyon sayılmaz

const rad = Math.PI / 180;

/**
 * Kullanıcının bakışına göre sağa yatış (derece, sağ pozitif). Sensör yoksa null.
 * Ham açı yerine yerçekimi yönü kullanılır: telefon dik tutulsa da, ekran aşağı baksa da
 * 25° yatış gerçekten 25° demektir.
 */
export function tiltDegrees(e: { beta: number | null; gamma: number | null }, screenAngle: number): number | null {
  if (e.beta === null || e.beta === undefined) return null;
  const angle = ((screenAngle % 360) + 360) % 360;
  const landscape = angle === 90 || angle === 270;
  if (!landscape && (e.gamma === null || e.gamma === undefined)) return null;
  const s = landscape ? Math.sin(e.beta * rad) : Math.cos(e.beta * rad) * Math.sin(e.gamma! * rad);
  const deg = Math.asin(Math.max(-1, Math.min(1, s))) / rad;
  return angle === 180 || angle === 270 ? -deg : deg;
}

/** Eğimden −1..1 direksiyon. `neutral`: sürüş başındaki eğim (düz sayılır). */
export function steerFromTilt(deg: number, neutral: number): number {
  const d = deg - neutral;
  const mag = Math.abs(d);
  if (mag < DEAD_ZONE || mag > IGNORE_ABOVE) return 0;
  return Math.sign(d) * Math.min(1, (mag - DEAD_ZONE) / (FULL_LOCK - DEAD_ZONE));
}
