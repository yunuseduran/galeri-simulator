// Hesap ve oturum: Supabase üzerinden (bkz. cloud.ts).
// Oyunun geri kalanı eşzamanlı `currentUser()` ile çalışır; oturum açılışta
// `initCloud()` tarafından hazırlanır.

import { cloudLogin, cloudLogout, cloudRegister, saveKeyFor, sessionUsername, type AuthResult } from "./cloud";

export type { AuthResult };
export { saveKeyFor };

/** Giriş yapmış kullanıcının görünen adı ya da null */
export function currentUser(): string | null {
  return sessionUsername();
}

export function register(username: string, pass: string): Promise<AuthResult> {
  return cloudRegister(username, pass);
}

export function login(username: string, pass: string): Promise<AuthResult> {
  return cloudLogin(username, pass);
}

export function logout(): Promise<void> {
  return cloudLogout();
}
