import { useState } from "react";
import { Logo } from "./Logo";
import { login, register } from "../game/auth";
import { hasLegacyAccounts, useLeague } from "../game/cloud";
import { peekPendingInvite } from "../game/pendingInvite";
import { fmtMoney } from "../game/state";
import { cityName } from "../data/cities";

export function Login({ onAuthed }: { onAuthed: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const board = useLeague().rows.slice(0, 5);

  async function submit() {
    if (busy) return;
    setError(null);
    setBusy(true);
    const res = mode === "register" ? await register(username, pass) : await login(username, pass);
    setBusy(false);
    if (res.ok) {
      onAuthed();
    } else {
      setError(res.error);
    }
  }

  return (
    <div className="newgame">
      <Logo size={92} />
      <h1>GALERİ HAYATI SİMÜLATÖRÜ</h1>
      <p className="tagline">
        Hesabınla giriş yap, kaldığın yerden devam et ve diğer oyuncularla yarış!
      </p>

      <div className="card">
        <div className="row" style={{ gap: 8, marginBottom: 14 }}>
          <button
            className={mode === "login" ? "primary" : ""}
            style={{ flex: 1 }}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
          >
            🔑 Giriş Yap
          </button>
          <button
            className={mode === "register" ? "primary" : ""}
            style={{ flex: 1 }}
            onClick={() => {
              setMode("register");
              setError(null);
            }}
          >
            ✨ Kayıt Ol
          </button>
        </div>

        <div className="field">
          <label>Kullanıcı Adı</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="ör. galerici34"
            maxLength={20}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>
        <div className="field">
          <label>Şifre</label>
          <input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="••••••"
            maxLength={32}
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
        </div>

        {error && (
          <div style={{ color: "var(--red)", fontSize: 13.5, marginBottom: 10 }}>⚠️ {error}</div>
        )}

        <button
          className="primary"
          style={{ width: "100%", padding: 12, fontSize: 16 }}
          disabled={busy || username.trim().length < 3 || pass.length < 6}
          onClick={submit}
        >
          {busy ? "⏳ Bekleyin…" : mode === "register" ? "✨ Hesabı Oluştur" : "🔑 Giriş Yap"}
        </button>

        <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 12, marginBottom: 0 }}>
          🔒 İlerlemen buluta kaydedilir: başka bir telefondan aynı kullanıcı adıyla girip kaldığın
          yerden devam edebilirsin. Kullanıcı adı 3-16 karakter, şifre en az 6 karakter.
          {peekPendingInvite() && (
            <>
              <br />
              <strong style={{ color: "var(--accent2)" }}>
                🏁 Bir lige davet edildin! Giriş yap ya da kayıt ol, sonra katılma ekranı açılacak.
              </strong>
            </>
          )}
          {hasLegacyAccounts() && (
            <>
              <br />
              <strong style={{ color: "var(--accent2)" }}>
                Bu cihazda eski bir galerin var: "Kayıt Ol" ile yeni hesap açınca ilerlemen o hesaba taşınır.
              </strong>
            </>
          )}
        </p>
      </div>

      {board.length > 0 && (
        <div className="card" style={{ marginTop: 14, textAlign: "left" }}>
          <h3 style={{ margin: "0 0 10px" }}>🏆 En İyi Galericiler</h3>
          <table className="city-table">
            <thead>
              <tr>
                <th>Sıra</th>
                <th>Oyuncu</th>
                <th>Galeri</th>
                <th>Toplam Kâr</th>
              </tr>
            </thead>
            <tbody>
              {board.map((p, i) => (
                <tr key={p.userId}>
                  <td>{i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`}</td>
                  <td>{p.username}</td>
                  <td>
                    {p.galleryName}
                    <span style={{ color: "var(--muted)" }}> · {cityName(p.homeCity)}</span>
                  </td>
                  <td style={{ color: p.totalProfit >= 0 ? "var(--green)" : "var(--red)", fontWeight: 700 }}>
                    {fmtMoney(p.totalProfit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
