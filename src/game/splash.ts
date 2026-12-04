/** Açılış ekranında logonun en az görüneceği süre */
export const SPLASH_MIN_MS = 1600;

/** Açılış ekranı kalkabilir mi: oyun hazır olmalı; süre dolmuş ya da oyuncu dokunmuş olmalı */
export function splashDone(p: { ready: boolean; elapsed: number; skipped: boolean }): boolean {
  return p.ready && (p.skipped || p.elapsed >= SPLASH_MIN_MS);
}
