// Davet linkiyle gelinince kod saklanır; oturum ve oyun hazır olunca katılma penceresi açılır.
// Web: adres çubuğundaki /davet/KOD. Android ve iPhone: uygulama linki (https://<site>/davet/KOD) → appUrlOpen.

import { App } from "@capacitor/app";
import { codeFromUrl } from "./invite";

const KEY = "galeri-sim-pending-invite";

function store(url: string): boolean {
  const code = codeFromUrl(url);
  if (!code) return false;
  localStorage.setItem(KEY, code);
  window.dispatchEvent(new Event("galeri-invite"));
  return true;
}

/** Açılışta bir kez çağrılır */
export function capturePendingInvite(): void {
  if (store(window.location.href)) {
    // adres çubuğunda kalmasın (yenileyince tekrar sormasın)
    window.history.replaceState(null, "", "/");
  }
  void App.addListener("appUrlOpen", (e) => {
    store(e.url);
  }).catch(() => {
    /* web'de eklenti yok */
  });
}

export function peekPendingInvite(): string | null {
  return localStorage.getItem(KEY);
}

export function takePendingInvite(): string | null {
  const code = localStorage.getItem(KEY);
  localStorage.removeItem(KEY);
  return code;
}
