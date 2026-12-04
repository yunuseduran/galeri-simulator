// Kupa puanı, kapışma ve özel lig: sunucu fonksiyonlarına ince sarmalayıcılar.
// Kuralların hepsi veritabanında (supabase/migrations/0003_lig_kapisma.sql).

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { cloudClient, sessionUserId } from "./cloud";
import { tierOf, type Tier } from "./tiers";

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

function errorText(message: string | undefined): string {
  const m = message ?? "";
  if (/oturum yok|jwt/i.test(m)) return "Önce giriş yap.";
  if (/fetch|network/i.test(m)) return "Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.";
  return m || "Bir sorun oluştu.";
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<Result<T>> {
  const client = cloudClient();
  if (!client || !sessionUserId()) return { ok: false, error: "Önce giriş yap." };
  try {
    const { data, error } = await client.rpc(fn, args);
    if (error) return { ok: false, error: errorText(error.message) };
    return { ok: true, value: data as T };
  } catch (e) {
    return { ok: false, error: errorText((e as Error).message) };
  }
}

// ---------- kapışma ----------

export const findDuel = () => call<string>("find_duel");
export const challengeFriend = (userId: string) => call<string>("challenge_friend", { p_user: userId });
export const resolveDuels = () => call<number>("resolve_duels");

export interface DuelView {
  id: string;
  ranked: boolean;
  opponent: string;
  isBot: boolean;
  startsAt: Date;
  endsAt: Date;
  me: number;
  them: number;
  status: "active" | "done";
  result: "win" | "loss" | "draw" | null;
  delta: number | null;
}

interface DuelRow {
  id: string;
  a: string;
  b: string | null;
  bot_name: string | null;
  bot_target: number | null;
  ranked: boolean;
  starts_at: string;
  ends_at: string;
  a_start: number;
  a_last: number;
  b_start: number;
  b_last: number;
  status: "active" | "done";
  winner: string | null;
  a_delta: number;
  b_delta: number;
}

function toView(r: DuelRow, me: string, names: Map<string, string>): DuelView {
  const mine = r.a === me;
  const starts = new Date(r.starts_at);
  const ends = new Date(r.ends_at);
  const myScore = mine ? Number(r.a_last) - Number(r.a_start) : Number(r.b_last) - Number(r.b_start);
  let theirs: number;
  if (!r.b) {
    const total = ends.getTime() - starts.getTime();
    const frac = Math.min(1, Math.max(0, (Math.min(Date.now(), ends.getTime()) - starts.getTime()) / total));
    theirs = Math.round(Number(r.bot_target ?? 0) * frac);
  } else theirs = mine ? Number(r.b_last) - Number(r.b_start) : Number(r.a_last) - Number(r.a_start);
  const otherId = mine ? r.b : r.a;
  const delta = r.status === "done" ? Number(mine ? r.a_delta : r.b_delta) : null;
  return {
    id: r.id,
    ranked: r.ranked,
    opponent: r.bot_name ?? (otherId ? names.get(otherId) ?? "Rakip" : "Rakip"),
    isBot: !r.b,
    startsAt: starts,
    endsAt: ends,
    me: myScore,
    them: theirs,
    status: r.status,
    // kazanan yoksa: yapay zekâ kazandıysa puan düşmüştür, değilse berabere
    result: r.status === "active" ? null : r.winner === me ? "win" : r.winner ? "loss" : (delta ?? 0) < 0 ? "loss" : "draw",
    delta,
  };
}

export interface CompeteState {
  trophies: number;
  wins: number;
  losses: number;
  tier: Tier;
  duels: DuelView[];
  todayStarted: number;
  loading: boolean;
  reload: () => void;
}

const DAY_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" });

/** Kendi puanın ve kapışmaların; kapışmalar değişince kendiliğinden yenilenir */
export function useCompete(): CompeteState {
  const [state, setState] = useState<Omit<CompeteState, "reload" | "tier">>({
    trophies: 0,
    wins: 0,
    losses: 0,
    duels: [],
    todayStarted: 0,
    loading: true,
  });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    const client = cloudClient();
    const me = sessionUserId();
    if (!client || !me) {
      setState((s) => ({ ...s, loading: false }));
      return;
    }
    let alive = true;
    (async () => {
      await call("resolve_duels");
      const [rating, duels] = await Promise.all([
        client.from("ratings").select("trophies, wins, losses").eq("user_id", me).maybeSingle(),
        client.from("duels").select("*").order("starts_at", { ascending: false }).limit(20),
      ]);
      const rows = (duels.data ?? []) as DuelRow[];
      const ids = Array.from(new Set(rows.flatMap((r) => [r.a, r.b]).filter((x): x is string => !!x && x !== me)));
      const names = new Map<string, string>();
      if (ids.length) {
        const { data } = await client.from("league").select("user_id, username").in("user_id", ids);
        for (const n of data ?? []) names.set(n.user_id as string, n.username as string);
      }
      if (!alive) return;
      const today = DAY_FMT.format(new Date());
      setState({
        trophies: Number(rating.data?.trophies ?? 0),
        wins: Number(rating.data?.wins ?? 0),
        losses: Number(rating.data?.losses ?? 0),
        duels: rows.map((r) => toView(r, me, names)),
        todayStarted: rows.filter((r) => r.a === me && r.ranked && DAY_FMT.format(new Date(r.starts_at)) === today).length,
        loading: false,
      });
    })();
    const channel: RealtimeChannel = client
      .channel(`duels-${me}-${tick}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "duels" }, () => alive && reload())
      .subscribe();
    return () => {
      alive = false;
      void client.removeChannel(channel);
    };
  }, [tick, reload]);

  return { ...state, tier: tierOf(state.trophies), reload };
}

// ---------- özel lig ----------

export interface LeagueSummary {
  id: string;
  name: string;
  code: string;
  members: number;
  isOwner: boolean;
}

export interface Standing {
  userId: string;
  username: string;
  galleryName: string | null;
  weekProfit: number;
  lastWeekProfit: number;
  trophies: number;
  flagged: boolean;
  relegation: boolean;
  isOwner: boolean;
}

export const createLeague = (name: string) => call<{ id: string; code: string }>("create_league", { p_name: name });
export const previewLeague = (code: string) =>
  call<{ id: string; name: string; members: number; full: boolean; member: boolean }>("preview_league", { p_code: code });
export const joinLeague = (code: string) => call<string>("join_league", { p_code: code });
export const leaveLeague = (id: string) => call<void>("leave_league", { p_id: id });
export const kickMember = (id: string, userId: string) => call<void>("kick_member", { p_id: id, p_user: userId });
export const closeLeague = (id: string) => call<void>("close_league", { p_id: id });

export async function myLeagues(): Promise<Result<LeagueSummary[]>> {
  const r = await call<Record<string, unknown>[]>("my_leagues");
  if (!r.ok) return r;
  return {
    ok: true,
    value: (r.value ?? []).map((x) => ({
      id: x.id as string,
      name: x.name as string,
      code: x.code as string,
      members: Number(x.members),
      isOwner: !!x.is_owner,
    })),
  };
}

export async function leagueStandings(id: string): Promise<Result<Standing[]>> {
  const r = await call<Record<string, unknown>[]>("league_standings", { p_id: id });
  if (!r.ok) return r;
  return {
    ok: true,
    value: (r.value ?? []).map((x) => ({
      userId: x.user_id as string,
      username: x.username as string,
      galleryName: (x.gallery_name as string) ?? null,
      weekProfit: Number(x.week_profit),
      lastWeekProfit: Number(x.last_week_profit),
      trophies: Number(x.trophies),
      flagged: !!x.flagged,
      relegation: !!x.relegation,
      isOwner: !!x.is_owner,
    })),
  };
}

/** Haftanın bitişi (pazartesi 00:00, Türkiye = UTC+3) */
export function weekEndsAt(now = new Date()): Date {
  const tr = new Date(now.getTime() + 3 * 3600_000);
  const dow = (tr.getUTCDay() + 6) % 7; // pazartesi 0
  const monday = Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), tr.getUTCDate() - dow + 7);
  return new Date(monday - 3 * 3600_000);
}
