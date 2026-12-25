// Özel lig davet kodu ve linki

const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

export function isInviteCode(s: string): boolean {
  return CODE_RE.test(s);
}

/** `…/davet/ABC123` biçimindeki linkten kodu çıkarır */
export function codeFromUrl(url: string): string | null {
  const m = /\/davet\/([A-Za-z0-9]{6})(?:[/?#]|$)/.exec(url);
  if (!m) return null;
  const code = m[1].toUpperCase();
  return isInviteCode(code) ? code : null;
}

const ORIGIN = (import.meta.env?.VITE_INVITE_ORIGIN as string | undefined)?.replace(/\/$/, "") || null;

/** Sitedeki gizlilik sayfası; uygulamanın içinde de tarayıcıda açılır */
export const PRIVACY_URL = `${ORIGIN ?? ""}/gizlilik.html`;

/** Site yayında değilse null: yalnız kod paylaşılır */
export function inviteUrl(code: string): string | null {
  return ORIGIN ? `${ORIGIN}/davet/${code}` : null;
}

export function inviteText(leagueName: string, code: string): string {
  const url = inviteUrl(code);
  return (
    `🏁 Oto Baron'da "${leagueName}" ligime katıl! ` +
    (url ? `${url} ` : "") +
    `Davet kodu: ${code} (Lig → Özel Ligler → Kodla Katıl)`
  );
}
