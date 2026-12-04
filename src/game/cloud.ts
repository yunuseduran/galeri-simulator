// Bulut hesabı, kayıt eşitleme ve canlı lig (Supabase).
// Telefondaki kayıt asıl kaynaktır. Bulut açılışta eşitlenir; sonra değişiklikler 15 sn
// biriktirilip (ya da uygulama arka plana geçince hemen) tek tek sunucuya gönderilir.
// Sunucu kaydı denetler, ligi kendisi yazar.

import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { GameState } from "../types";
import { reconcile, uploadable, usernameKey, usernameToEmail, validateUsername } from "./cloudLogic";

export type AuthResult = { ok: true } | { ok: false; error: string };
export type CloudStatus = "offline" | "syncing" | "synced" | "flagged" | "error";

const SESSION_KEY = "galeri-sim-session-v2";
const SAVE_PREFIX = "galeri-sim-save-v1::";
const REV_PREFIX = "galeri-sim-rev::";
const DIRTY_PREFIX = "galeri-sim-dirty::";
const RESET_PREFIX = "galeri-sim-reset::";
const NOTICE_KEY = "galeri-sim-cloud-notice";
const LEGACY_ACCOUNTS = "galeri-sim-accounts-v1";
const LEGACY_SESSION = "galeri-sim-session-v1";
const LEGACY_PROFILES = "galeri-sim-profiles-v1";
const SAVE_DELAY = 15000;
const RETRY_DELAY = 30000;
const INIT_TIMEOUT = 6000;

const URL = import.meta.env?.VITE_SUPABASE_URL as string | undefined;
const ANON = import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined;

const supabase: SupabaseClient | null =
  URL && ANON ? createClient(URL, ANON, { auth: { persistSession: true, storageKey: "galeri-sim-auth" } }) : null;

// ---------- yerel oturum ve anahtarlar (eşzamanlı okunur) ----------

interface LocalSession {
  userId: string;
  username: string;
}

function readSession(): LocalSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as LocalSession) : null;
  } catch {
    return null;
  }
}

function writeSession(s: LocalSession | null) {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
}

/** Rekabet modülü (compete.ts) için */
export function cloudClient(): SupabaseClient | null {
  return supabase;
}

export function sessionUserId(): string | null {
  return readSession()?.userId ?? null;
}

export function sessionUsername(): string | null {
  return readSession()?.username ?? null;
}

export function saveKeyFor(username: string): string {
  return SAVE_PREFIX + usernameKey(username);
}

const key = (prefix: string, username: string) => prefix + usernameKey(username);
const localRev = (u: string) => Number(localStorage.getItem(key(REV_PREFIX, u)) ?? 0) || 0;
const setLocalRev = (u: string, rev: number) => localStorage.setItem(key(REV_PREFIX, u), String(rev));
const isDirty = (u: string) => localStorage.getItem(key(DIRTY_PREFIX, u)) === "1";
const setDirty = (u: string, v: boolean) =>
  v ? localStorage.setItem(key(DIRTY_PREFIX, u), "1") : localStorage.removeItem(key(DIRTY_PREFIX, u));
const resetPending = (u: string) => localStorage.getItem(key(RESET_PREFIX, u)) === "1";

// ---------- durum (arayüz için) ----------

interface Snapshot {
  status: CloudStatus;
  reason: string | null;
  notice: string | null;
}

let snapshot: Snapshot = {
  status: "offline",
  reason: null,
  notice: typeof localStorage === "undefined" ? null : localStorage.getItem(NOTICE_KEY),
};
const listeners = new Set<() => void>();

function setStatus(status: CloudStatus, reason: string | null = null) {
  snapshot = { ...snapshot, status, reason };
  listeners.forEach((l) => l());
}

export function dismissCloudNotice() {
  localStorage.removeItem(NOTICE_KEY);
  snapshot = { ...snapshot, notice: null };
  listeners.forEach((l) => l());
}

/** `reason`: işaret nedeni ya da hata açıklaması; `notice`: oyuncuya bir kez gösterilecek bilgi */
export function useCloudStatus(): Snapshot & { flagReason: string | null } {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot
  );
  return { ...s, flagReason: s.status === "flagged" ? s.reason : null };
}

// ---------- kayıt gönderme ----------

interface SubmitResult {
  status: "ok" | "stale";
  rev: number;
  flagged: boolean;
  flag_reason: string | null;
  data?: GameState;
}

class PermanentError extends Error {}

let lastSynced: string | null = null; // son başarıyla gönderilen (ilansız) kayıt metni
let pending: GameState | null = null;
let timer = 0;
let inFlight: Promise<void> | null = null;
let reconciled = false;
let reloading = false;

/** Buluttaki kayıt telefona yazıldı ve sayfa yenileniyor: oyun bu arada yerel kaydı ezmemeli */
export function isCloudReloading(): boolean {
  return reloading;
}

function applyFlag(r: { flagged: boolean; flag_reason: string | null }) {
  setStatus(r.flagged ? "flagged" : "synced", r.flagged ? r.flag_reason : null);
}

/** Buluttaki daha yeni kayıt telefona yazılır ve oyun yeniden yüklenir */
function adoptCloud(username: string, data: GameState, rev: number, notice?: string) {
  reloading = true;
  pending = null;
  localStorage.setItem(saveKeyFor(username), JSON.stringify(data));
  setLocalRev(username, rev);
  setDirty(username, false);
  if (notice) localStorage.setItem(NOTICE_KEY, notice);
  window.location.reload();
}

function classify(error: { message?: string; code?: string; status?: number }): Error {
  const m = (error.message ?? "").toLowerCase();
  if (error.status === 401 || error.status === 403 || m.includes("jwt") || m.includes("oturum yok")) {
    return new PermanentError("Oturumun sona erdi. Çıkış yapıp yeniden giriş yap.");
  }
  // hesap başka cihazdan silinmiş: kayıt hiçbir zaman gidemez
  if (error.code === "23503" || m.includes("foreign key")) {
    return new PermanentError("Hesabın bulunamadı (silinmiş olabilir). Çıkış yapıp yeniden kayıt ol.");
  }
  if (m.includes("geçersiz kayıt") || m.includes("çok büyük")) {
    return new PermanentError("Kayıt sunucuya kabul edilmedi.");
  }
  return new Error(error.message ?? "bağlantı");
}

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase!.rpc(name, args);
  if (error) throw classify(error);
  return data as T;
}

/** Yeni oyun isteği sunucuya ulaşana kadar telefonda saklanır */
async function runPendingReset(username: string) {
  if (!resetPending(username)) return;
  await rpc("reset_save");
  localStorage.removeItem(key(RESET_PREFIX, username));
}

async function submit(username: string, state: GameState): Promise<void> {
  const json = JSON.stringify(uploadable(state));
  if (json === lastSynced) {
    setDirty(username, false);
    return;
  }
  const rev = localRev(username) + 1;
  if (snapshot.status !== "flagged") setStatus("syncing");
  const r = await rpc<SubmitResult>("submit_save", { p_data: JSON.parse(json), p_rev: rev });
  if (r.status === "stale") {
    if (r.data) adoptCloud(username, r.data, Number(r.rev), "Başka bir cihazdaki daha yeni kaydın yüklendi.");
    return;
  }
  setLocalRev(username, rev);
  lastSynced = json;
  if (readSession()?.username === username && pending === null) setDirty(username, false);
  applyFlag(r);
}

/** Tek seferde bir gönderim; gönderim sürerken gelen değişiklik bir sonrakine kalır */
function flush(): Promise<void> {
  if (timer) {
    window.clearTimeout(timer);
    timer = 0;
  }
  if (inFlight) return inFlight;
  const s = readSession();
  if (!supabase || !s || reloading) return Promise.resolve();
  inFlight = (async () => {
    try {
      if (!reconciled) await syncOnStart(s);
      await runPendingReset(s.username);
      const state = pending;
      pending = null;
      if (state) await submit(s.username, state);
    } catch (e) {
      if (e instanceof PermanentError) {
        setStatus("error", e.message);
        return;
      }
      setStatus("offline");
      timer = window.setTimeout(() => void flush(), RETRY_DELAY);
    } finally {
      inFlight = null;
      if (pending && !timer && !reloading && snapshot.status !== "error") {
        timer = window.setTimeout(() => void flush(), SAVE_DELAY);
      }
    }
  })();
  return inFlight;
}

/** Her oyun değişikliğinde çağrılır; birikip buluta gider */
export function queueSave(state: GameState): void {
  const s = readSession();
  if (!supabase || !s || reloading || !state.started) return;
  pending = state;
  setDirty(s.username, true);
  if (!timer && !inFlight) timer = window.setTimeout(() => void flush(), SAVE_DELAY);
}

/** Oyuncu "Oyunu Sıfırla" dedi: buluttaki kayıt da silinecek (internet yoksa sonra) */
export function requestCloudReset(): void {
  const s = readSession();
  if (!s) return;
  localStorage.setItem(key(RESET_PREFIX, s.username), "1");
  pending = null;
  lastSynced = null;
  if (timer) {
    window.clearTimeout(timer);
    timer = 0;
  }
  if (supabase) void flush();
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  window.addEventListener("online", () => {
    if ((pending || !reconciled) && readSession()) void flush();
  });
  // uygulama arka plana geçerken bekleyen kayıt hemen gitsin
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && pending) void flush();
  });
  window.addEventListener("pagehide", () => {
    if (pending) void flush();
  });
}

// ---------- açılış ----------

/** Eski (yalnız telefonda) hesabın kaydı yeni hesaba taşınır, eski anahtarlar silinir */
function migrateLegacySave(username: string) {
  const target = saveKeyFor(username);
  let accounts: Record<string, { username: string }> = {};
  try {
    accounts = JSON.parse(localStorage.getItem(LEGACY_ACCOUNTS) ?? "{}");
  } catch {
    /* bozuksa yok say */
  }
  const ids = Object.keys(accounts);
  if (!ids.length) return;
  if (!localStorage.getItem(target)) {
    const lastId = localStorage.getItem(LEGACY_SESSION);
    const sameName = ids.find((id) => usernameKey(accounts[id].username) === usernameKey(username));
    const pick = sameName ?? (lastId && accounts[lastId] ? lastId : ids.length === 1 ? ids[0] : null);
    const raw = pick ? localStorage.getItem(SAVE_PREFIX + pick) : null;
    if (raw) {
      localStorage.setItem(target, raw);
      setDirty(username, true);
    }
  }
  for (const id of ids) if (SAVE_PREFIX + id !== target) localStorage.removeItem(SAVE_PREFIX + id);
  localStorage.removeItem(LEGACY_ACCOUNTS);
  localStorage.removeItem(LEGACY_SESSION);
  localStorage.removeItem(LEGACY_PROFILES);
}

/** Bu cihazda eski (yalnız telefonda) hesap var mı — giriş ekranı uyarısı için */
export function hasLegacyAccounts(): boolean {
  return !!localStorage.getItem(LEGACY_ACCOUNTS);
}

async function syncOnStart(s: LocalSession) {
  if (!supabase) return;
  migrateLegacySave(s.username);
  await runPendingReset(s.username);
  const { data, error } = await supabase.from("saves").select("data, rev, flagged, flag_reason").maybeSingle();
  if (error) throw classify(error);
  const localRaw = localStorage.getItem(saveKeyFor(s.username));
  const cloud = data ? { rev: Number(data.rev), hasSave: true } : null;
  const action = reconcile({ rev: localRev(s.username), hasSave: !!localRaw, dirty: isDirty(s.username) }, cloud);
  reconciled = true;
  if ((action === "pull" || action === "pull-conflict") && data) {
    const notice = action === "pull-conflict" ? "Başka bir cihazdaki daha yeni kaydın yüklendi; bu telefondaki son ilerleme kullanılmadı." : undefined;
    if (initDone) {
      adoptCloud(s.username, data.data as GameState, Number(data.rev), notice); // oyun açıldıktan sonra: yeniden yükle
      return;
    }
    localStorage.setItem(saveKeyFor(s.username), JSON.stringify(data.data));
    setLocalRev(s.username, Number(data.rev));
    setDirty(s.username, false);
    if (notice) {
      localStorage.setItem(NOTICE_KEY, notice);
      snapshot = { ...snapshot, notice };
    }
    lastSynced = JSON.stringify(data.data);
    applyFlag(data);
  } else if (action === "push" && localRaw) {
    if (cloud) setLocalRev(s.username, Math.max(localRev(s.username), cloud.rev));
    await submit(s.username, JSON.parse(localRaw) as GameState);
  } else if (data) {
    lastSynced = JSON.stringify(uploadable(JSON.parse(localRaw ?? "null") ?? data.data));
    applyFlag(data);
  } else setStatus("synced");
}

let initDone = false;

/** Uygulama çizilmeden önce: oturumu geri yükler ve kaydı eşitler. Hiçbir zaman reddetmez. */
export async function initCloud(): Promise<void> {
  if (!supabase) return;
  const client = supabase;
  let abandoned = false;
  const work = (async () => {
    const { data, error } = await client.auth.getSession();
    if (abandoned) return;
    const local = readSession();
    if (!data.session) {
      // yalnızca sunucu "oturum yok" derse çıkış; bağlantı hatasında yerel oturumla devam
      if (!error && local) writeSession(null);
      if (error) setStatus("offline");
      return;
    }
    if (!local || local.userId !== data.session.user.id) {
      const { data: p } = await client.from("profiles").select("username").eq("id", data.session.user.id).maybeSingle();
      if (abandoned || !p) return;
      writeSession({ userId: data.session.user.id, username: p.username });
    }
    await syncOnStart(readSession()!);
  })();
  try {
    await Promise.race([work, new Promise((_, reject) => window.setTimeout(() => reject(new Error("zaman aşımı")), INIT_TIMEOUT))]);
  } catch {
    // zaman aşımı: oyun telefondaki kayıtla açılır; geç gelen eşitleme oyunu yeniden yükleyerek uygulanır
    abandoned = true;
    if (snapshot.status !== "error") setStatus("offline");
    void work.catch(() => {});
  } finally {
    initDone = true;
  }
}

// ---------- hesap ----------

function authError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered") || m.includes("database error saving new user")) {
    return "Bu kullanıcı adı zaten alınmış.";
  }
  if (m.includes("not confirmed")) return "Sunucuda e-posta doğrulaması açık; yöneticinin kapatması gerekiyor.";
  if (m.includes("password")) return "Şifre en az 6 karakter olmalı.";
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "Kullanıcı adı ya da şifre hatalı.";
  if (m.includes("fetch") || m.includes("network")) return "Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.";
  return "Bir sorun oluştu: " + message;
}

export async function cloudRegister(name: string, pass: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: "Sunucu ayarları eksik." };
  const bad = validateUsername(name);
  if (bad) return { ok: false, error: bad };
  if (pass.length < 6) return { ok: false, error: "Şifre en az 6 karakter olmalı." };
  try {
    // profil, sunucuda kayıtla aynı anda açılır; ad alınmışsa hesap hiç oluşmaz
    const { data, error } = await supabase.auth.signUp({
      email: usernameToEmail(name),
      password: pass,
      options: { data: { username: name.trim() } },
    });
    if (error) return { ok: false, error: authError(error.message) };
    if (!data.session || !data.user) {
      return { ok: false, error: "Sunucuda e-posta doğrulaması açık; yöneticinin kapatması gerekiyor." };
    }
    writeSession({ userId: data.user.id, username: name.trim() });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: authError((e as Error).message) };
  }
}

export async function cloudLogin(name: string, pass: string): Promise<AuthResult> {
  if (!supabase) return { ok: false, error: "Sunucu ayarları eksik." };
  if (!name.trim() || !pass) return { ok: false, error: "Kullanıcı adı ve şifre gir." };
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(name), password: pass });
    if (error || !data.user) return { ok: false, error: authError(error?.message ?? "invalid login") };
    const { data: p } = await supabase.from("profiles").select("username").eq("id", data.user.id).maybeSingle();
    writeSession({ userId: data.user.id, username: p?.username ?? name.trim() });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: authError((e as Error).message) };
  }
}

export async function cloudLogout(): Promise<void> {
  if (pending) {
    // bekleyen kayıt gitsin, ama çıkış takılmasın
    await Promise.race([flush(), new Promise((r) => window.setTimeout(r, 3000))]);
  }
  writeSession(null);
  pending = null;
  lastSynced = null;
  reconciled = false;
  await supabase?.auth.signOut({ scope: "local" }).catch(() => {});
}

export async function deleteAccount(): Promise<AuthResult> {
  const s = readSession();
  if (!supabase || !s) return { ok: false, error: "Oturum yok." };
  try {
    await rpc("delete_account");
  } catch (e) {
    return { ok: false, error: authError((e as Error).message) };
  }
  if (timer) window.clearTimeout(timer);
  pending = null;
  for (const p of [SAVE_PREFIX, REV_PREFIX, DIRTY_PREFIX, RESET_PREFIX]) localStorage.removeItem(key(p, s.username));
  writeSession(null);
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return { ok: true };
}

// ---------- canlı lig ----------

export interface LeagueRow {
  userId: string;
  username: string;
  galleryName: string | null;
  homeCity: number | null;
  totalProfit: number;
  carsSold: number;
  reputation: number;
  level: number;
  day: number;
  flagged: boolean;
  trophies: number;
}

const COLUMNS = "user_id, username, gallery_name, home_city, total_profit, cars_sold, reputation, level, day, flagged, trophies";

function toRow(r: Record<string, unknown>): LeagueRow {
  return {
    userId: r.user_id as string,
    username: r.username as string,
    galleryName: (r.gallery_name as string) ?? null,
    homeCity: (r.home_city as number) ?? null,
    totalProfit: Number(r.total_profit),
    carsSold: Number(r.cars_sold),
    reputation: Number(r.reputation),
    level: Number(r.level),
    day: Number(r.day),
    flagged: !!r.flagged,
    trophies: Number(r.trophies ?? 0),
  };
}

let channelSeq = 0;

/** İlk 100 oyuncu, kendi satırın ve gerçek sıran; lig değiştikçe kendiliğinden yenilenir */
export function useLeague(): { rows: LeagueRow[]; me: LeagueRow | null; myRank: number | null; total: number; loading: boolean; error: boolean } {
  const [rows, setRows] = useState<LeagueRow[]>([]);
  const [me, setMe] = useState<LeagueRow | null>(null);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(!!supabase);
  const [error, setError] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let alive = true;
    let refetch = 0;
    const load = async () => {
      const userId = readSession()?.userId;
      const [top, count, mine] = await Promise.all([
        client.from("league").select(COLUMNS).eq("flagged", false).order("total_profit", { ascending: false }).limit(100),
        client.from("league").select("user_id", { count: "exact", head: true }).eq("flagged", false),
        userId ? client.from("league").select(COLUMNS).eq("user_id", userId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      ]);
      if (!alive) return;
      setLoading(false);
      if (top.error) {
        setError(true);
        return;
      }
      setError(false);
      setRows((top.data ?? []).map(toRow));
      setTotal(count.count ?? 0);
      const mineRow = mine.data ? toRow(mine.data as Record<string, unknown>) : null;
      setMe(mineRow);
      if (mineRow && !mineRow.flagged) {
        const above = await client
          .from("league")
          .select("user_id", { count: "exact", head: true })
          .eq("flagged", false)
          .gt("total_profit", mineRow.totalProfit);
        if (alive) setMyRank((above.count ?? 0) + 1);
      } else setMyRank(null);
    };
    void load();
    const channel: RealtimeChannel = client
      .channel(`league-live-${++channelSeq}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "league" }, () => {
        if (!refetch) refetch = window.setTimeout(() => ((refetch = 0), void load()), 800);
      })
      .subscribe();
    return () => {
      alive = false;
      window.clearTimeout(refetch);
      void client.removeChannel(channel);
    };
  }, []);

  return { rows, me, myRank, total, loading, error };
}

/** Bir kümedeki oyuncular kupa puanına göre (ilk 100); Kümem görünümü için */
export async function tierLeague(min: number, max: number | null): Promise<LeagueRow[] | null> {
  if (!supabase) return null;
  let q = supabase.from("league").select(COLUMNS).eq("flagged", false).gte("trophies", min);
  if (max !== null) q = q.lt("trophies", max);
  const { data, error } = await q.order("trophies", { ascending: false }).limit(100);
  return error ? null : (data ?? []).map((r) => toRow(r as Record<string, unknown>));
}
