import { useState } from "react";
import { LEGAL_LABELS, STAFF_DEFS } from "../types";
import {
  fmtMoney,
  hasCase,
  hasLawyer,
  legalCost,
  LEGAL_SUE_COST,
  SENET_NOTICE_COST,
  SENET_SUE_COST,
  settleCost,
  useGame,
} from "../game/state";
import { lawyerLevel, lawyerName, MAX_OPEN_CASES } from "../game/cases";
import { sfx } from "../game/sound";
import { CaseDetail, counterparty, KIND_LABEL, StrengthBar } from "./legal/CaseDetail";

const STATUS_TAG: Record<string, { cls: string; text: string }> = {
  aktif: { cls: "green", text: "Aktif" },
  gecikmis: { cls: "red", text: "Gecikmiş" },
  tamam: { cls: "blue", text: "Tamamlandı" },
  zarar: { cls: "red", text: "Batık" },
};

const CASE_TAG: Record<string, { cls: string; text: string }> = {
  kazanildi: { cls: "green", text: "Kazanıldı" },
  uzlasildi: { cls: "blue", text: "Uzlaşıldı" },
  kaybedildi: { cls: "red", text: "Kaybedildi" },
};

export function Lawyer() {
  const { state, dispatch } = useGame();
  const [openId, setOpenId] = useState<string | null>(null);
  const lawyer = hasLawyer(state);
  const level = lawyerLevel(state);
  const staff = STAFF_DEFS.avukat;
  const openCases = state.cases.filter((c) => c.status === "acik").sort((a, b) => a.hearingDay - b.hearingDay);
  const closedCases = state.cases
    .filter((c) => c.status !== "acik")
    .sort((a, b) => (b.closedDay ?? 0) - (a.closedDay ?? 0))
    .slice(0, 10);
  const urgent = openCases.filter((c) => c.openedDay <= state.day && c.hearingDay <= state.day + 1);
  const shortCars = state.inventory.filter((o) => o.legal && !hasCase(state, { carId: o.car.id }));
  const liveNotes = state.notes.filter((n) => n.status === "aktif" || n.status === "gecikmis");
  const outstanding = liveNotes.reduce((s, n) => s + n.remaining, 0);

  return (
    <div className="subview">
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row between">
          <div>
            <h3 style={{ margin: 0 }}>⚖️ Hukuk Bürosu</h3>
            <div className="sub" style={{ marginBottom: 0 }}>
              Dava dosyaları, delil toplama, duruşmalar ve senet tahsilatı burada.
            </div>
          </div>
          {lawyer ? (
            <span className="tag green">
              {staff.emoji} {lawyerName(state)} · {"★".repeat(level)}
              {"☆".repeat(5 - level)} · ücretler yarı fiyat
            </span>
          ) : (
            <span className="tag yellow">
              Kadrolu avukat yok — Ofis → Ekip'ten işe alın (haftalık {fmtMoney(staff.weeklySalary)})
            </span>
          )}
        </div>
      </div>

      {urgent.length > 0 && (
        <div className="card hearing-alert">
          🏛️ <strong>{urgent.some((c) => c.hearingDay <= state.day) ? "Bugün duruşman var!" : "Yarın duruşman var."}</strong>{" "}
          {urgent.map((c) => c.carLabel).join(", ")} — duruşmaya girmezsen dava gıyabında kaybedilir.
        </div>
      )}

      <div className="section-title">
        🗂️ Dava Dosyaları ({openCases.length}/{MAX_OPEN_CASES})
      </div>
      {openCases.length === 0 ? (
        <div className="empty" style={{ padding: 16 }}>
          Açık dava yok. Hacizli/rehinli araç alırsan ya da senedin ödenmezse dosya açılır; delil topla, duruşmada savun.
        </div>
      ) : (
        <div className="grid" style={{ marginBottom: 14 }}>
          {openCases.map((c) => {
            const pending = c.openedDay > state.day;
            const days = c.hearingDay - state.day;
            return (
              <button key={c.id} className="card case-card" onClick={() => setOpenId(c.id)}>
                <div className="row between">
                  <strong>{KIND_LABEL[c.kind]}</strong>
                  <span className={`tag ${pending ? "blue" : days <= 0 ? "red" : days === 1 ? "yellow" : "blue"}`}>
                    {pending ? "dilekçe bekleniyor" : days <= 0 ? "Duruşma bugün" : days === 1 ? "Duruşma yarın" : `Duruşma ${days} gün sonra`}
                  </span>
                </div>
                <div className="sub" style={{ margin: "4px 0" }}>
                  {c.carLabel} · karşı taraf: {counterparty(c)}
                </div>
                <StrengthBar c={c} />
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  {Object.keys(c.evidence).length} delil toplandı · dosyayı açmak için dokun
                </div>
              </button>
            );
          })}
        </div>
      )}

      {shortCars.length > 0 && (
        <>
          <div className="section-title">🚨 Tebligatlı Araçlar (dosya sınırı dolu)</div>
          <div className="grid" style={{ marginBottom: 14 }}>
            {shortCars.map((o) => {
              const daysLeft = (o.legalDeadline ?? state.day) - state.day;
              const settle = settleCost(state, o);
              const sue = legalCost(state, LEGAL_SUE_COST);
              return (
                <div className="card" key={o.car.id} style={{ borderColor: "var(--red)" }}>
                  <h3>
                    {o.car.year} {o.car.brand} {o.car.model}
                  </h3>
                  <div className="sub" style={{ color: "var(--red)" }}>
                    {LEGAL_LABELS[o.legal!]} · icraya {daysLeft > 0 ? `${daysLeft} gün` : "son gün!"}
                  </div>
                  <div className="row">
                    <button
                      className="small success"
                      disabled={state.money < settle}
                      onClick={() => {
                        sfx.cash();
                        dispatch({ type: "LEGAL_SETTLE", carId: o.car.id });
                      }}
                    >
                      🤝 Uzlaş ({fmtMoney(settle)}) · kesin çözüm
                    </button>
                    <button
                      className="small"
                      disabled={state.money < sue}
                      onClick={() => dispatch({ type: "LEGAL_SUE", carId: o.car.id })}
                    >
                      ⚖️ Dava Aç ({fmtMoney(sue)}) · %{lawyer ? 85 : 65} kazanma
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="section-title">🧾 Senetler</div>
      <div className="row between" style={{ marginBottom: 8 }}>
        <span style={{ fontSize: 13.5 }}>
          {liveNotes.length} açık senet · alacak <strong style={{ color: "var(--accent2)" }}>{fmtMoney(outstanding)}</strong>
        </span>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>Taksitler haftalık, gün sonunda otomatik tahsil edilir.</span>
      </div>
      {state.notes.length === 0 ? (
        <div className="empty" style={{ padding: 16 }}>
          Henüz senetli satış yok. Müşteriyle fiyatta anlaşınca "Senetli" seçeneğiyle taksitli satabilirsiniz — daha yüksek fiyat, ama ödemeyen çıkabilir.
        </div>
      ) : (
        <div className="grid" style={{ marginBottom: 14 }}>
          {[...state.notes].reverse().map((n) => {
            const st = STATUS_TAG[n.status];
            const live = n.status === "aktif" || n.status === "gecikmis";
            const inCourt = hasCase(state, { noteId: n.id });
            const notice = legalCost(state, SENET_NOTICE_COST);
            const sue = legalCost(state, SENET_SUE_COST);
            return (
              <div className="card" key={n.id}>
                <div className="row between">
                  <h3 style={{ margin: 0 }}>{n.buyerName}</h3>
                  <span className={`tag ${inCourt ? "yellow" : st.cls}`}>{inCourt ? "⚖️ Davada" : st.text}</span>
                </div>
                <div className="sub">{n.carLabel}</div>
                <div className="partbar">
                  <div className="track">
                    <div
                      className="fill"
                      style={{ width: `${Math.round(((n.total - n.remaining) / n.total) * 100)}%`, background: "var(--green)" }}
                    />
                  </div>
                  <span className="pct" style={{ width: 80 }}>
                    {n.paidCount}/{n.count}
                  </span>
                </div>
                <div style={{ fontSize: 13, margin: "6px 0" }}>
                  Kalan: <strong>{fmtMoney(n.remaining)}</strong> · taksit {fmtMoney(n.installment)}
                  {live && !inCourt && <span style={{ color: "var(--muted)" }}> · sonraki: gün {n.nextDueDay}</span>}
                  {inCourt && <span style={{ color: "var(--muted)" }}> · taksitler dava bitene kadar durdu</span>}
                </div>
                {n.status === "gecikmis" && !inCourt && (
                  <div className="row">
                    <button
                      className="small"
                      disabled={state.money < notice}
                      onClick={() => dispatch({ type: "SENET_NOTICE", noteId: n.id })}
                    >
                      📨 İhtar ({fmtMoney(notice)})
                    </button>
                    <button
                      className="small danger"
                      disabled={state.money < sue}
                      onClick={() => dispatch({ type: "SENET_SUE", noteId: n.id })}
                    >
                      ⚖️ İcra Takibi ({fmtMoney(sue)})
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {closedCases.length > 0 && (
        <>
          <div className="section-title">📁 Kapanan Dosyalar</div>
          <div className="grid">
            {closedCases.map((c) => (
              <button key={c.id} className="card case-card" onClick={() => setOpenId(c.id)}>
                <div className="row between">
                  <strong>{KIND_LABEL[c.kind]}</strong>
                  <span className={`tag ${CASE_TAG[c.status].cls}`}>{CASE_TAG[c.status].text}</span>
                </div>
                <div className="sub" style={{ margin: "4px 0 0" }}>
                  {c.carLabel} · gün {c.closedDay}
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {openId && <CaseDetail caseId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
