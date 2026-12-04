// Bulut hesabı, kayıt eşitleme ve canlı lig (Supabase).
// Telefondaki kayıt asıl kaynaktır; bulut, açılışta eşitlenir ve her değişiklik
// 3 sn sonra sunucuya gönderilir. Sunucu kaydı denetler, ligi kendisi yazar.

import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { GameState } from "../types";
import { reconcile, usernameKey, usernameToEmail, validateUsername } from "./cloudLogic";

export type AuthResult = { ok: true } | { ok: false; error: string };
export type CloudStatus = "offline" | "syncing" | "synced" | "flagged";

const SESSION_KEY = "galeri-sim-session-v2";
const SAVE_PREFIX = "galeri-sim-save-v1::";
const REV_PREFIX = "galeri-sim-rev::";
const SAVE_DELAY = 3000;
const INIT_TIMEOUT = 6000;

const URL = import.meta.env?.VITE_SUPABASE_URL as string | undefined;
const ANON = import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined;

const supabase: SupabaseClient | null =
  URL && ANON ? createClient(URL, ANON, { auth: { persistSession: true, storageKey: "galeri-sim-auth" } }) : null;

// ---------- yerel oturum (eşzamanlı okunur) ----------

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

export function sessionUsername(): string | null {
  return readSession()?.username ?? null;
}

export function saveKeyFor(username: string): string {
  return SAVE_PREFIX + usernameKey(username);
}

function revKey(username: string) {
  return REV_PREFIX + usernameKey(username);
}

function localRev(username: string): number {
  return Number(localStorage.getItem(revKey(username)) ?? 0) || 0;
}

function setLocalRev(username: string, rev: number) {
  localStorage.setItem(revKey(username), String(rev));
}

// ---------- durum (arayüz için) ----------

let status: CloudStatus = "offline";
let flagReason: string | null = null;
const listeners = new Set<() => void>();
let snapshot: { status: CloudStatus; flagReason: string | null } = { status, flagReason };

function setStatus(next: CloudStatus, reason: string | null = flagReason) {
  status = next;
  flagReason = reason;
  snapshot = { status, flagReason };
  listeners.forEach((l) => l());
}

export function useCloudStatus(): { status: CloudStatus; flagReason: string | null } {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot
  );
}

// ---------- kayıt gönderme ----------

interface SubmitResult {
  status: "ok" | "stale";
  rev: number;
  flagged: boolean;
  flag_reason: string | null;
  data?: GameState;
}

let lastSynced: string | null = null; // son başarıyla gönderilen kayıt metni
let cloudHasSave = false;
let pending: GameState | null = null;
let timer = 0;
let pendingReset: Promise<void> | null = null;

function applyFlag(r: { flagged: boolean; flag_reason: string | null }) {
  setStatus(r.flagged ? "flagged" : "synced", r.flagged ? r.flag_reason : null);
}

/** Buluttaki daha yeni kayıt telefona yazılır ve oyun yeniden yüklenir */
function adoptCloud(username: string, data: GameState, rev: number) {
  localStorage.setItem(saveKeyFor(username), JSON.stringify(data));
  setLocalRev(username, rev);
  lastSynced = null;
  window.dispatchEvent(new Event("galeri-cloud-pulled"));
}

async function submit(username: string, json: string): Promise<void> {
  if (!supabase) return;
  const rev = localRev(username) + 1;
  setStatus(status === "flagged" ? "flagged" : "syncing");
  const { data, error } = await supabase.rpc("submit_save", { p_data: JSON.parse(json), p_rev: rev });
  if (error) throw error;
  const r = data as SubmitResult;
  if (r.status === "stale") {
    if (r.data) adoptCloud(username, r.data, Number(r.rev));
    return;
  }
  setLocalRev(username, rev);
  lastSynced = json;
  cloudHasSave = true;
  applyFlag(r);
}

async function flush() {
  timer = 0;
  const s = readSession();
  const state = pending;
  if (!s || !state || !supabase) return;
  pending = null;
  try {
    if (pendingReset) await pendingReset;
    const json = JSON.stringify(state);
    if (json === lastSynced) return;
    await submit(s.username, json);
  } catch {
    pending = pending ?? state; // sonra tekrar dene
    setStatus("offline");
    timer = window.setTimeout(flush, 30000);
  }
}

/** Her oyun değişikliğinde çağrılır; 3 sn sonra son hâl buluta gider */
export function queueSave(state: GameState): void {
  if (!supabase || !readSession()) return;
  if (!state.started) {
    // yeni oyun: buluttaki eski kayıt ve işaret silinir
    if (cloudHasSave && !pendingReset) {
      cloudHasSave = false;
      lastSynced = null;
      pendingReset = resetCloudSave().finally(() => (pendingReset = null));
    }
    return;
  }
  pending = state;
  if (!timer) timer = window.setTimeout(flush, SAVE_DELAY);
}

export async function resetCloudSave(): Promise<void> {
  if (!supabase || !readSession()) return;
  const { error } = await supabase.rpc("reset_save");
  if (!error) setStatus("synced", null);
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    if (pending && !timer) timer = window.setTimeout(flush, 500);
  });
  window.addEventListener("galeri-cloud-pulled", () => window.location.reload());
}

// ---------- açılış ----------

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => window.setTimeout(() => reject(new Error("zaman aşımı")), ms))]);
}

/** Eski (yalnız telefonda) hesabın kaydı yeni anahtara taşınır */
function migrateLegacySave(username: string) {
  const key = saveKeyFor(username);
  if (localStorage.getItem(key)) return;
  const legacy = SAVE_PREFIX + username.trim().toLowerCase();
  const raw = localStorage.getItem(legacy);
  if (raw) localStorage.setItem(key, raw);
}

async function syncOnStart(s: LocalSession) {
  if (!supabase) return;
  migrateLegacySave(s.username);
  const { data, error } = await supabase.from("saves").select("data, rev, flagged, flag_reason").maybeSingle();
  if (error) throw error;
  const localRaw = localStorage.getItem(saveKeyFor(s.username));
  const cloud = data ? { rev: Number(data.rev), hasSave: true } : null;
  cloudHasSave = !!data;
  const action = reconcile({ rev: localRev(s.username), hasSave: !!localRaw }, cloud);
  if (action === "pull" && data) {
    localStorage.setItem(saveKeyFor(s.username), JSON.stringify(data.data));
    setLocalRev(s.username, Number(data.rev));
    lastSynced = JSON.stringify(data.data);
    applyFlag(data);
  } else if (action === "push" && localRaw) {
    if (cloud && localRev(s.username) <= cloud.rev) setLocalRev(s.username, cloud.rev);
    await submit(s.username, localRaw);
  } else if (data) {
    lastSynced = localRaw;
    applyFlag(data);
  } else setStatus("synced", null);
}

/** Uygulama çizilmeden önce: oturumu geri yükler ve kaydı eşitler. Hiçbir zaman reddetmez. */
export async function initCloud(): Promise<void> {
  if (!supabase) return;
  try {
    await withTimeout(
      (async () => {
        const { data } = await supabase.auth.getSession();
        const local = readSession();
        if (!data.session) {
          if (local) writeSession(null); // oturum düşmüş: yeniden giriş gerekir
          return;
        }
        if (!local || local.userId !== data.session.user.id) {
          const { data: p } = await supabase.from("profiles").select("username").eq("id", data.session.user.id).maybeSingle();
          if (!p) return;
          writeSession({ userId: data.session.user.id, username: p.username });
        }
        await syncOnStart(readSession()!);
      })(),
      INIT_TIMEOUT
    );
  } catch {
    setStatus("offline");
  }
}

// ---------- hesap ----------

function authError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered")) return "Bu kullanıcı adı zaten alınmış.";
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
    const { data, error } = await supabase.auth.signUp({ email: usernameToEmail(name), password: pass });
    if (error) return { ok: false, error: authError(error.message) };
    if (!data.session || !data.user) {
      return { ok: false, error: "Sunucuda e-posta doğrulaması açık; yöneticinin kapatması gerekiyor." };
    }
    const claim = await supabase.rpc("claim_username", { p_username: name.trim() });
    if (claim.error) {
      await supabase.auth.signOut({ scope: "local" });
      return { ok: false, error: "Bu kullanıcı adı zaten alınmış." };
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
  if (timer) {
    window.clearTimeout(timer);
    await flush(); // bekleyen kayıt gitsin
  }
  writeSession(null);
  lastSynced = null;
  cloudHasSave = false;
  await supabase?.auth.signOut({ scope: "local" }).catch(() => {});
}

export async function deleteAccount(): Promise<AuthResult> {
  const s = readSession();
  if (!supabase || !s) return { ok: false, error: "Oturum yok." };
  const { error } = await supabase.rpc("delete_account");
  if (error) return { ok: false, error: authError(error.message) };
  if (timer) window.clearTimeout(timer);
  pending = null;
  localStorage.removeItem(saveKeyFor(s.username));
  localStorage.removeItem(revKey(s.username));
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
}

const COLUMNS = "user_id, username, gallery_name, home_city, total_profit, cars_sold, reputation, level, day, flagged";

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
  };
}

/** İlk 100 oyuncu + kendi satırın; lig değiştikçe kendiliğinden yenilenir */
export function useLeague(): { rows: LeagueRow[]; me: LeagueRow | null; loading: boolean; error: boolean } {
  const [rows, setRows] = useState<LeagueRow[]>([]);
  const [me, setMe] = useState<LeagueRow | null>(null);
  const [loading, setLoading] = useState(!!supabase);
  const [error, setError] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let alive = true;
    let refetch = 0;
    const load = async () => {
      const userId = readSession()?.userId;
      const [top, mine] = await Promise.all([
        client.from("league").select(COLUMNS).eq("flagged", false).order("total_profit", { ascending: false }).limit(100),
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
      setMe(mine.data ? toRow(mine.data as Record<string, unknown>) : null);
    };
    void load();
    const channel: RealtimeChannel = client
      .channel("league-live")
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

  return { rows, me, loading, error };
}
