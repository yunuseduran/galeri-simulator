import { useCallback, useEffect, useState } from "react";
import {
  challengeFriend,
  closeLeague,
  createLeague,
  joinLeague,
  kickMember,
  leagueStandings,
  leaveLeague,
  myLeagues,
  previewLeague,
  weekEndsAt,
  type LeagueSummary,
  type Standing,
} from "../../game/compete";
import { sessionUserId, useCloudStatus } from "../../game/cloud";
import { inviteText, inviteUrl, isInviteCode } from "../../game/invite";
import { fmtMoney } from "../../game/state";
import { tierOf } from "../../game/tiers";

function countdown(to: Date): string {
  const ms = to.getTime() - Date.now();
  const d = Math.floor(ms / 86400_000);
  const h = Math.floor((ms % 86400_000) / 3600_000);
  return d > 0 ? `${d} gün ${h} saat` : `${h} saat`;
}

async function share(league: LeagueSummary): Promise<string> {
  const text = inviteText(league.name, league.code);
  const url = inviteUrl(league.code) ?? undefined;
  try {
    if (navigator.share) {
      await navigator.share({ title: "Oto Baron ligi", text, url });
      return "";
    }
  } catch {
    /* kullanıcı vazgeçti ya da desteklenmiyor: panoya kopyala */
  }
  try {
    await navigator.clipboard.writeText(text);
    return "Davet metni kopyalandı, WhatsApp'a yapıştırabilirsin.";
  } catch {
    return `Davet kodu: ${league.code}`;
  }
}

function LeagueDetail({ league, onBack, onChanged }: { league: LeagueSummary; onBack: () => void; onChanged: () => void }) {
  const [rows, setRows] = useState<Standing[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const me = sessionUserId();

  const load = useCallback(async () => {
    const r = await leagueStandings(league.id);
    if (r.ok) setRows(r.value);
    else setMsg(r.error);
  }, [league.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (p: Promise<{ ok: boolean; error?: string }>, ok: string): Promise<boolean> => {
    const r = await p;
    setMsg(r.ok ? ok : (r as { error: string }).error);
    void load();
    onChanged();
    return r.ok;
  };

  const owner = rows?.find((r) => r.isOwner)?.userId === me;

  return (
    <div>
      <div className="row between" style={{ marginBottom: 10 }}>
        <button className="small" onClick={onBack}>
          ← Liglerim
        </button>
        <span className="sub" style={{ margin: 0 }}>
          Hafta bitişine {countdown(weekEndsAt())}
        </span>
      </div>
      <div className="card">
        <div className="row between">
          <div>
            <h3 style={{ margin: 0 }}>🏁 {league.name}</h3>
            <div className="sub" style={{ marginBottom: 0 }}>
              {league.members}/12 üye · Kod: <strong>{league.code}</strong> · Sıralama bu haftanın kârına göre
            </div>
          </div>
          <button className="primary" onClick={async () => setMsg((await share(league)) || null)}>
            📨 Davet Et
          </button>
        </div>
        {msg && <div style={{ fontSize: 13, marginTop: 6 }}>{msg}</div>}
      </div>

      {!rows ? (
        <div className="card" style={{ color: "var(--muted)" }}>
          Yükleniyor…
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflowX: "auto" }}>
          <table className="city-table">
            <thead>
              <tr>
                <th>Sıra</th>
                <th>Oyuncu</th>
                <th title="Bu hafta kazanılan rozet">🏅 Bu hafta</th>
                <th className="hide-narrow">🏅 Toplam</th>
                <th>Haftalık kâr</th>
                <th title="Geçen hafta kazanılan rozet">🏅 Geçen h.</th>
                <th>Küme</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.userId} className={(r.userId === me ? "league-row-me " : "") + (r.relegation ? "relegation-row " : "") + (tierOf(r.trophies).group === "Baron" ? "baron-row" : "")}>
                  <td>{i + 1}.</td>
                  <td>
                    {r.isOwner && <span title="Lig sahibi">🔑 </span>}
                    {r.username}
                    {r.userId === me ? " (SİZ)" : ""}
                    {r.flagged && <span style={{ color: "var(--red)" }}> ⚠️ denetimde</span>}
                    {r.relegation && <div style={{ color: "var(--red)", fontSize: 11.5 }}>⬇️ düşme hattı</div>}
                  </td>
                  <td style={{ fontWeight: 800, color: "var(--accent2)" }}>{r.weekBadges}</td>
                  <td className="hide-narrow">{r.totalBadges}</td>
                  <td style={{ color: r.weekProfit >= 0 ? "var(--green)" : "var(--red)" }}>{fmtMoney(r.weekProfit)}</td>
                  <td>{r.lastWeekBadges}</td>
                  <td>{tierOf(r.trophies).group === "Baron" ? "👑 Baron" : tierOf(r.trophies).short}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {r.userId !== me && (
                      <button className="small" onClick={() => act(challengeFriend(r.userId), `${r.username} ile dostluk kapışması başladı (24 saat).`)}>
                        🤝 Kapış
                      </button>
                    )}
                    {owner && r.relegation && r.userId !== me && (
                      <button
                        className="small danger"
                        style={{ marginLeft: 4 }}
                        onClick={() =>
                          confirm(`${r.username} ligden çıkarılsın mı? 7 gün geri katılamaz.`) &&
                          act(kickMember(league.id, r.userId), `${r.username} ligden çıkarıldı.`)
                        }
                      >
                        Çıkar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="sub">
        Sıralama bu hafta kazanılan rozete göredir (her başarım kademesi bir rozet; eşitlikte haftalık kâr).
        Hafta bitince geçen haftanın rozetine göre en alttaki 3 üye düşme hattına girer (geçen haftadan beri ligde en az 6 kişi varsa).
        Moderatör bu hafta onları ligden çıkarabilir; çıkarılan 7 gün geri katılamaz.
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button
          className="danger"
          onClick={() => confirm("Ligden ayrılmak istediğine emin misin?") && act(leaveLeague(league.id), "Ligden ayrıldın.").then((ok) => ok && onBack())}
        >
          🚪 Ligden Ayrıl
        </button>
        {owner && (
          <button
            className="danger"
            onClick={() => confirm("Lig kapatılsın mı? Tüm üyeler çıkarılır.") && act(closeLeague(league.id), "Lig kapatıldı.").then((ok) => ok && onBack())}
          >
            ❌ Ligi Kapat
          </button>
        )}
      </div>
    </div>
  );
}

export function PrivateLeagues({ initialCode }: { initialCode?: string | null }) {
  const cloud = useCloudStatus();
  const [leagues, setLeagues] = useState<LeagueSummary[] | null>(null);
  const [open, setOpen] = useState<LeagueSummary | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState(initialCode ?? "");
  const [preview, setPreview] = useState<{ name: string; members: number; full: boolean } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await myLeagues();
    if (r.ok) setLeagues(r.value);
    else setMsg(r.error);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const c = code.trim().toUpperCase();
    setPreview(null);
    if (!isInviteCode(c)) return;
    let current = true; // eski koda gelen geç yanıt yeni kodun önizlemesini ezmesin
    void previewLeague(c).then((r) => current && r.ok && setPreview(r.value));
    return () => {
      current = false;
    };
  }, [code]);

  if (cloud.status === "offline") {
    return <div className="card" style={{ color: "var(--muted)" }}>☁️✕ Özel ligler için internet bağlantısı gerekiyor.</div>;
  }
  if (open) {
    return (
      <LeagueDetail
        league={open}
        onBack={() => {
          setOpen(null);
          void load();
        }}
        onChanged={() => void load()}
      />
    );
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    await fn();
    setBusy(false);
  };

  return (
    <div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>🏁 Liglerim</h3>
        {!leagues ? (
          <div style={{ color: "var(--muted)" }}>Yükleniyor…</div>
        ) : leagues.length === 0 ? (
          <div style={{ color: "var(--muted)" }}>Henüz bir özel ligde değilsin. Kendi ligini kur ya da arkadaşının koduyla katıl.</div>
        ) : (
          <div className="league-list">
            {leagues.map((l) => (
              <button key={l.id} className="league-item" onClick={() => setOpen(l)}>
                <strong>
                  {l.isOwner ? "👑 " : ""}
                  {l.name}
                </strong>
                <span>{l.members}/12 üye →</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>➕ Lig Kur</h3>
        <div className="row">
          <input value={name} maxLength={24} placeholder="Lig adı (ör. Sanayi Kurtları)" onChange={(e) => setName(e.target.value)} />
          <button
            className="primary"
            disabled={busy || name.trim().length < 3}
            onClick={() =>
              run(async () => {
                const r = await createLeague(name);
                if (!r.ok) return setMsg(r.error);
                setName("");
                await load();
                setMsg(`Lig kuruldu! Davet kodu: ${r.value.code}`);
              })
            }
          >
            Kur
          </button>
        </div>
        <div className="sub" style={{ marginBottom: 0 }}>En çok 12 üye. Sen moderatör olursun.</div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>🔑 Kodla Katıl</h3>
        <div className="row">
          <input
            value={code}
            maxLength={6}
            placeholder="ABC234"
            style={{ textTransform: "uppercase", letterSpacing: 2 }}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button
            className="primary"
            disabled={busy || !preview || preview.full}
            onClick={() =>
              run(async () => {
                const r = await joinLeague(code);
                if (!r.ok) return setMsg(r.error);
                setCode("");
                await load();
                setMsg("Lige katıldın!");
              })
            }
          >
            Katıl
          </button>
        </div>
        {preview && (
          <div className="sub" style={{ marginBottom: 0 }}>
            🏁 {preview.name} · {preview.members}/12 üye {preview.full && "· Lig dolu"}
          </div>
        )}
      </div>
      {msg && <div className="card" style={{ fontSize: 13.5 }}>{msg}</div>}
    </div>
  );
}
