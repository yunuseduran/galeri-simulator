import { requestCloudReset } from "../game/cloud";
import { useState } from "react";
import type { GameState } from "../types";
import { isMuted, setMuted, sfx } from "../game/sound";
import { migrateSave, useGame } from "../game/state";
import { currentUser } from "../game/auth";
import { deleteAccount } from "../game/cloud";
import { canNotify, remindersOn, setReminders } from "../game/notify";
import { useMyTrophies } from "../game/compete";
import { Modal } from "./ui";
import { PRIVACY_URL } from "../game/invite";
import { CAR_PHOTOS } from "../data/carPhotos";

export const APP_VERSION = "1.0";

export function Settings({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const [muted, setMutedState] = useState(isMuted());
  const [backup, setBackup] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const trophies = useMyTrophies();
  const [remind, setRemind] = useState(remindersOn());
  const [credits, setCredits] = useState(false);

  async function copyBackup() {
    const json = JSON.stringify(state);
    setBackup(json);
    try {
      await navigator.clipboard.writeText(json);
      setMsg({ ok: true, text: "Kayıt panoya kopyalandı. Güvenli bir yere yapıştırıp saklayın." });
    } catch {
      setMsg({ ok: true, text: "Aşağıdaki kutudaki metni tümünü seçip kopyalayın." });
    }
  }

  function restore() {
    try {
      const parsed = JSON.parse(backup) as GameState;
      if (!migrateSave(JSON.parse(backup))) throw new Error("geçersiz");
      if (!confirm("Mevcut ilerlemeniz bu yedekle DEĞİŞTİRİLECEK. Devam edilsin mi?")) return;
      dispatch({ type: "LOAD_SAVE", save: parsed });
      setMsg({ ok: true, text: "Yedek yüklendi." });
    } catch {
      setMsg({ ok: false, text: "Bu metin geçerli bir oyun yedeği değil." });
    }
  }

  return (
    <Modal title="⚙️ Ayarlar" onClose={onClose}>
      <div className="row between" style={{ marginBottom: 12 }}>
        <span>🔊 Ses efektleri</span>
        <button
          onClick={() => {
            const m = !muted;
            setMuted(m);
            setMutedState(m);
            if (!m) sfx.click();
          }}
        >
          {muted ? "Kapalı — Aç" : "Açık — Kapat"}
        </button>
      </div>

      {canNotify() && (
        <div className="row between" style={{ marginBottom: 12 }}>
          <span>👑 Baron yolu hatırlatmaları</span>
          <button
            onClick={async () => {
              const on = !remind;
              setRemind(on);
              const ok = await setReminders(on, trophies);
              if (on && !ok) setMsg({ ok: false, text: "Bildirim izni kapalı. Telefonun ayarlarından Oto Baron için bildirimleri aç." });
            }}
          >
            {remind ? "Açık — Kapat" : "Kapalı — Aç"}
          </button>
        </div>
      )}

      <div className="row between" style={{ marginBottom: 12 }}>
        <span>🎓 Oyun turu</span>
        <button
          onClick={() => {
            onClose();
            window.dispatchEvent(new Event("galeri-start-tour"));
          }}
        >
          Turu Yeniden Başlat
        </button>
      </div>

      <div className="section-title" style={{ marginTop: 6 }}>
        💾 Kayıt yedeği
      </div>
      <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 0 }}>
        İlerlemeniz bu cihazda otomatik kaydedilir. Başka cihaza taşımak ya da güvenceye almak için yedeği
        kopyalayın; yüklemek için metni kutuya yapıştırın.
      </p>
      <textarea
        value={backup}
        onChange={(e) => setBackup(e.target.value)}
        placeholder="Yedek metni burada görünür / yapıştırılır"
        rows={4}
        style={{ width: "100%", fontSize: 11, fontFamily: "monospace" }}
      />
      <div className="row" style={{ marginTop: 8 }}>
        <button onClick={copyBackup}>📋 Yedeği Kopyala</button>
        <button className="success" disabled={backup.trim().length < 10} onClick={restore}>
          📥 Yedeği Yükle
        </button>
      </div>
      {msg && (
        <div style={{ fontSize: 13, marginTop: 8, color: msg.ok ? "var(--green)" : "var(--red)" }}>{msg.text}</div>
      )}

      <div className="section-title">⚠️ Tehlikeli bölge</div>
      <button
        className="danger"
        onClick={() => {
          if (confirm("Tüm ilerleme silinecek ve yeni oyun başlayacak. Bu işlem geri alınamaz. Emin misiniz?")) {
            requestCloudReset();
              dispatch({ type: "RESET" });
            onClose();
          }
        }}
      >
        🗑️ Oyunu Sıfırla
      </button>
      <button
        className="danger"
        style={{ marginLeft: 8 }}
        onClick={async () => {
          const name = currentUser();
          if (!confirm("Hesabını ve buluttaki tüm ilerlemeni kalıcı olarak silmek istediğine emin misin?")) return;
          const typed = prompt(
            `Hesabın ve tüm ilerlemen kalıcı olarak silinecek. Onaylamak için kullanıcı adını yaz: ${name}`
          );
          if (!name || typed?.trim() !== name) return;
          const r = await deleteAccount();
          if (r.ok) window.location.reload();
          else setMsg({ ok: false, text: r.error });
        }}
      >
        ❌ Hesabı Sil
      </button>

      <button style={{ marginTop: 12 }} onClick={() => setCredits(true)}>
        📷 Görsel kaynakları
      </button>
      <button style={{ marginTop: 12, marginLeft: 8 }} onClick={() => window.open(PRIVACY_URL, "_blank", "noopener,noreferrer")}>
        🔒 Gizlilik politikası
      </button>
      {credits && <PhotoCredits onClose={() => setCredits(false)} />}

      <p style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 14 }}>
        Oto Baron v{APP_VERSION} · Gün {state.day} · Seviye {state.level}
      </p>
      <div className="close-row">
        <button onClick={onClose}>Kapat</button>
      </div>
    </Modal>
  );
}

/** Fotoğraf lisansları fotoğrafçının adını, lisansı ve kaynağı göstermeyi gerektirir */
function PhotoCredits({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="📷 Görsel kaynakları" onClose={onClose} wide>
      <p style={{ fontSize: 13, color: "var(--muted)" }}>
        Araç fotoğrafları Wikimedia Commons'tan, serbest lisanslarla alınmıştır ve yalnız boyutları küçültülmüştür.
        Fotoğraflar modeli temsil eder; oyundaki aracın kendisi değildir. Markalar sahiplerine aittir.
      </p>
      <ul className="credits-list">
        {Object.entries(CAR_PHOTOS).map(([key, p]) => (
          <li key={key}>
            <strong>{key.replace("|", " ")}</strong> — {p.author} ·{" "}
            {p.licenseUrl ? (
              <a href={p.licenseUrl} target="_blank" rel="noopener noreferrer">
                {p.license}
              </a>
            ) : (
              p.license
            )}{" "}
            ·{" "}
            <a href={p.source} target="_blank" rel="noopener noreferrer">
              kaynak
            </a>
            {p.note && <span style={{ color: "var(--muted)" }}> · {p.note}</span>}
          </li>
        ))}
      </ul>
      <div className="close-row">
        <button onClick={onClose}>Kapat</button>
      </div>
    </Modal>
  );
}
