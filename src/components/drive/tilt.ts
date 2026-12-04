// Telefonu sağa-sola yatırarak direksiyon

const DEAD_ZONE = 3; // derece
const FULL_LOCK = 25; // derece

/** Kullanıcının bakışına göre sağa yatış (derece, sağ pozitif). Sensör yoksa null. */
export function tiltDegrees(e: { beta: number | null; gamma: number | null }, screenAngle: number): number | null {
  const angle = ((screenAngle % 360) + 360) % 360;
  const pick = angle === 90 ? e.beta : angle === 180 ? e.gamma : angle === 270 ? e.beta : e.gamma;
  if (pick === null || pick === undefined) return null;
  return angle === 180 || angle === 270 ? -pick : pick;
}

/** Eğimden −1..1 direksiyon. `neutral`: sürüş başındaki eğim (düz sayılır). */
export function steerFromTilt(deg: number, neutral: number): number {
  const d = deg - neutral;
  const mag = Math.abs(d);
  if (mag < DEAD_ZONE) return 0;
  return Math.sign(d) * Math.min(1, (mag - DEAD_ZONE) / (FULL_LOCK - DEAD_ZONE));
}
