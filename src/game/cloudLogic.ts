// Bulut hesabı için saf kurallar (testlenir)

const NAME_RE = /^[\p{L}\p{N}_]{3,16}$/u;

/** Hata metni ya da geçerliyse null */
export function validateUsername(name: string): string | null {
  const n = name.trim();
  if (n.length < 3) return "Kullanıcı adı en az 3 karakter olmalı.";
  if (n.length > 16) return "Kullanıcı adı en çok 16 karakter olabilir.";
  if (!NAME_RE.test(n)) return "Kullanıcı adında yalnızca harf, rakam ve _ olabilir.";
  return null;
}

/** Büyük-küçük harf farkı gözetmeyen anahtar (sunucudaki username_key ile aynı kural) */
export function usernameKey(name: string): string {
  return name.trim().toLocaleLowerCase("tr-TR");
}

/** Supabase e-posta ister: ad, oyuncunun hiç görmediği ASCII bir adrese dönüştürülür */
export function usernameToEmail(name: string): string {
  const hex = Array.from(new TextEncoder().encode(usernameKey(name)), (b) => b.toString(16).padStart(2, "0")).join("");
  return `u${hex}@oyuncu.galerisim.app`;
}

export interface SaveSide {
  rev: number;
  hasSave: boolean;
}

/** Açılışta telefon ve bulut kaydından hangisi geçerli: büyük sürüm kazanır */
export function reconcile(local: SaveSide, cloud: SaveSide | null): "push" | "pull" | "none" {
  const c = cloud?.hasSave ? cloud.rev : -1;
  const l = local.hasSave ? local.rev : -1;
  if (l === c) return "none";
  return l > c ? "push" : "pull";
}
