import { useState } from "react";
import { Logo } from "./Logo";
import { CITIES } from "../data/cities";
import { fmtMoney, START_MONEY, useGame } from "../game/state";
import { currentUser } from "../game/auth";
import { joinLeague } from "../game/compete";
import { peekPendingInvite, takePendingInvite } from "../game/pendingInvite";

function toast(text: string, kind: "olay" | "uyari") {
  window.dispatchEvent(new CustomEvent("galeri-toast", { detail: { text, kind } }));
}

export function NewGame() {
  const { dispatch } = useGame();
  const [name, setName] = useState(() => currentUser() ?? "");
  const [gallery, setGallery] = useState("");
  const [city, setCity] = useState(34);
  const [code, setCode] = useState(() => peekPendingInvite() ?? "");
  const [showHelp, setShowHelp] = useState(false);

  const canStart = name.trim().length > 0 && gallery.trim().length > 0;

  return (
    <div className="newgame">
      <Logo size={92} />
      <h1>GALERİ HAYATI SİMÜLATÖRÜ</h1>
      <p className="tagline">
        Türkiye'nin 81 ilinde araba al, tamir et, parlat... ve kârına sat!
      </p>

      <div className="card">
        <div className="field">
          <label>Adınız</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Adınız"
            maxLength={24}
          />
        </div>
        <div className="field">
          <label>Galeri Adı</label>
          <input
            value={gallery}
            onChange={(e) => setGallery(e.target.value)}
            placeholder="ör. Yıldız Otomotiv"
            maxLength={28}
          />
        </div>
        <div className="field">
          <label>Galerinizin Bulunduğu İl</label>
          <select value={city} onChange={(e) => setCity(Number(e.target.value))}>
            {CITIES.map((c) => (
              <option key={c.plate} value={c.plate}>
                {String(c.plate).padStart(2, "0")} — {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Lig kodu (isteğe bağlı)</label>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
            placeholder="Arkadaşının özel lig kodu"
            maxLength={8}
          />
        </div>

        <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 10px" }}>
          Herkes aynı koşulda başlar: {fmtMoney(START_MONEY)} sermaye.
        </p>

        <button
          className="primary"
          style={{ width: "100%", padding: 12, fontSize: 16 }}
          disabled={!canStart}
          onClick={() => {
            takePendingInvite(); // davet bu ekranda karşılandı; oyunda tekrar sorulmasın
            const leagueCode = code.trim();
            dispatch({
              type: "NEW_GAME",
              playerName: name.trim(),
              galleryName: gallery.trim(),
              homeCity: city,
            });
            if (leagueCode) {
              void joinLeague(leagueCode).then((r) => {
                // oyun ekranı (bildirim katmanı) açıldıktan sonra göster
                window.setTimeout(
                  () =>
                    r.ok
                      ? toast("🏁 Lige katıldın! Lig sekmesinden sıralamaya bakabilirsin.", "olay")
                      : toast("🏁 Lige katılınamadı: " + r.error, "uyari"),
                  600
                );
              });
            }
          }}
        >
          🔑 Galeriyi Aç!
        </button>

        <button
          style={{ width: "100%", marginTop: 8 }}
          onClick={() => setShowHelp(!showHelp)}
        >
          ❓ Nasıl Oynanır?
        </button>

        {showHelp && (
          <div style={{ fontSize: 13.5, lineHeight: 1.6, marginTop: 12, color: "var(--muted)" }}>
            <p>
              <strong style={{ color: "var(--text)" }}>1. Araç bul:</strong> 🛒 İlanlar sekmesinde
              Türkiye'nin her ilinden ilanlar var. Ucuza alabileceğin "acil satılık" araçları kolla!
            </p>
            <p>
              <strong style={{ color: "var(--text)" }}>2. Yerinde incele:</strong> Aracın bulunduğu
              ile git (yol para ve zaman harcar). Ekspertiz yaptır, 3 dakikalık test sürüşüne çık —
              arızalı araç sürüşte kendini ele verir: çekme, fren zayıflığı, hararet...
            </p>
            <p>
              <strong style={{ color: "var(--text)" }}>3. Pazarlık et:</strong> Satıcının sabrı
              sınırlı. Çok düşük teklif verirsen masadan kalkar!
            </p>
            <p>
              <strong style={{ color: "var(--text)" }}>4. Değerini artır:</strong> 🔧 Atölyede
              arızaları tamir et, koltuk kılıfı, jant, multimedya, seramik kaplama yaptır, detaylı
              temizlet.
            </p>
            <p>
              <strong style={{ color: "var(--text)" }}>5. Sat:</strong> Her gün galerine müşteri
              gelir. Kimi acelecidir yüksek öder, kimi sıkı pazarlıkçıdır. Titiz müşteri gizli
              arızayı yakalarsa itibarın zedelenir!
            </p>
            <p>
              <strong style={{ color: "var(--text)" }}>Dikkat:</strong> Her hafta kira ödersin,
              araçlar galeride beklerken bozulabilir, piyasa dalgalanır. İtibarın yükseldikçe daha
              çok ve daha cömert müşteri gelir.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
