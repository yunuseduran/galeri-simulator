// Bulut hesabı için saf kurallar (testlenir). Sunucudaki kurallarla birebir aynı olmalı:
// supabase/migrations/0002_inceleme.sql (username_key, kullanıcı adı deseni).

import type { GameState } from "../types";

/** Yalnızca İngilizce ve Türkçe harfler: benzer görünen yabancı harflerle taklit engellenir */
const NAME_RE = /^[A-Za-z0-9_ÇĞİÖŞÜçğıöşü]{3,16}$/;

const UPPER = "ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZ";
const LOWER = "abcçdefgğhıijklmnoöpqrsştuüvwxyz";

/** Hata metni ya da geçerliyse null */
export function validateUsername(name: string): string | null {
  const n = name.trim();
  if (n.length < 3) return "Kullanıcı adı en az 3 karakter olmalı.";
  if (n.length > 16) return "Kullanıcı adı en çok 16 karakter olabilir.";
  if (!NAME_RE.test(n)) return "Kullanıcı adında yalnızca harf, rakam ve _ olabilir.";
  return null;
}

/** Büyük-küçük harf farkı gözetmeyen anahtar; Türkçe I/İ elle eşlenir (cihaz diline bağlı değil) */
export function usernameKey(name: string): string {
  return Array.from(name.trim().normalize("NFC"), (ch) => {
    const i = UPPER.indexOf(ch);
    return i >= 0 ? LOWER[i] : ch;
  }).join("");
}

const ASCII: Record<string, string> = { ç: "c-", ğ: "g-", ı: "i-", ö: "o-", ş: "s-", ü: "u-" };

/**
 * Supabase e-posta ister: ad, oyuncunun hiç görmediği bir adrese dönüştürülür.
 * `.invalid` alanı hiçbir zaman kimseye ait olamaz; şifre sıfırlama postası kimsenin eline geçmez.
 */
export function usernameToEmail(name: string): string {
  const local = Array.from(usernameKey(name), (ch) => ASCII[ch] ?? ch).join("");
  return `${local}@oyuncu.galerisim.invalid`;
}

export interface LocalSide {
  rev: number;
  hasSave: boolean;
  /** son başarılı gönderimden sonra telefonda değişiklik oldu mu */
  dirty: boolean;
}

export interface CloudSide {
  rev: number;
  hasSave: boolean;
}

/**
 * Açılışta telefon ve bulut kaydından hangisi geçerli: büyük sürüm kazanır.
 * Sürümler eşitse ve telefonda gönderilmemiş (çevrimdışı) ilerleme varsa telefon kazanır.
 * Telefonda gönderilmemiş ilerleme varken bulut daha yeniyse bulut kazanır ama oyuncuya haber verilir.
 */
export function reconcile(local: LocalSide, cloud: CloudSide | null): "push" | "pull" | "pull-conflict" | "none" {
  const c = cloud?.hasSave ? cloud.rev : -1;
  const l = local.hasSave ? local.rev : -1;
  if (l > c) return "push";
  if (l < c) return local.hasSave && local.dirty ? "pull-conflict" : "pull";
  return local.hasSave && local.dirty ? "push" : "none";
}

/** Buluta giden kayıt: ilanlar (kaydın çoğu) gönderilmez, açılışta yeniden üretilir */
export function uploadable(state: GameState): GameState {
  // ilanlar yeniden üretilir; gelen satıcılar, favoriler ve bugünkü oto pazarı korunur
  return { ...state, listings: (state.listings ?? []).filter((l) => l.walkIn || l.fav || l.bazaar) };
}
