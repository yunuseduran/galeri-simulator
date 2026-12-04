import { useMemo, useState } from "react";
import type { LegalCase } from "../../types";
import {
  evidenceOptions,
  lawyerAdvice,
  settlementAmount,
  winChance,
} from "../../game/cases";
import { fmtMoney, useGame } from "../../game/state";
import { sfx } from "../../game/sound";
import { Modal } from "../ui";
import { Hearing } from "./Hearing";

export const KIND_LABEL: Record<LegalCase["kind"], string> = {
  arac: "🚗 Araç davası",
  senet: "🧾 Senet alacağı",
  musteri: "👤 Müşteri davası",
};

export function counterparty(c: LegalCase): string {
  return String(c.kind === "senet" ? c.vars.borclu : c.kind === "musteri" ? c.vars.musteri : c.vars.karsi);
}

export function StrengthBar({ c }: { c: LegalCase }) {
  const color = c.strength >= 60 ? "var(--green)" : c.strength >= 35 ? "var(--accent)" : "var(--red)";
  return (
    <div className="partbar" title="Dosyanın gücü">
      <span className="name">Dosya gücü</span>
      <div className="track">
        <div className="fill" style={{ width: `${c.strength}%`, background: color }} />
      </div>
      <span className="pct">{c.strength}</span>
    </div>
  );
}

const RESULT_ICON = { iyi: "✅", bos: "➖", ters: "❌" } as const;

export function CaseDetail({ caseId, onClose }: { caseId: string; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const c = state.cases.find((x) => x.id === caseId);
  const [inHearing, setInHearing] = useState(false);
  const evCount = c ? Object.keys(c.evidence).length : 0;
  // Tavsiye her açılışta yeniden çekilmesin: delil sayısı değişince güncellenir
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const advice = useMemo(() => (c ? lawyerAdvice(state, c, Math.random) : ""), [caseId, evCount, state.hour]);
  if (!c) return null;

  if (inHearing) return <Hearing caseId={caseId} onClose={() => setInHearing(false)} onDone={onClose} />;

  const opened = state.day >= c.openedDay;
  const open = c.status === "acik";
  const isDay = state.day >= c.hearingDay;
  const daysLeft = c.hearingDay - state.day;
  const opts = evidenceOptions(state, c);
  const settle = settlementAmount(state, c);
  const canSettleEarly = open && opened && c.kind !== "musteri" && (c.kind === "senet" || state.money >= settle);

  return (
    <Modal title={`${KIND_LABEL[c.kind]} — ${c.carLabel}`} onClose={onClose} wide>
      <div className="case-opening">{c.openingText}</div>
      <div className="row between" style={{ margin: "8px 0" }}>
        <span style={{ fontSize: 13.5 }}>
          Karşı taraf: <strong>{counterparty(c)}</strong>
        </span>
        <span className={`tag ${open ? (daysLeft <= 1 ? "red" : "yellow") : "blue"}`}>
          {!open
            ? "Dosya kapandı"
            : !opened
              ? `Dava dilekçesi ${c.openedDay - state.day} gün içinde gelecek`
              : isDay
                ? "🏛️ Duruşma bugün!"
                : `Duruşma ${daysLeft === 1 ? "yarın" : `${daysLeft} gün sonra`}`}
        </span>
      </div>
      <StrengthBar c={c} />
      {open && (
        <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>
          Bugünkü durumla kazanma şansı yaklaşık %{Math.round(winChance(c) * 100)}.
        </div>
      )}

      {open && <div className="lawyer-bubble">💼 {advice}</div>}

      {(open || evCount > 0) && (
        <div className="section-title" style={{ marginTop: 12 }}>
          🔎 Deliller
        </div>
      )}
      <div className="evidence-list">
        {Object.entries(c.evidence).map(([id, ev]) => (
          <div key={id} className={`evidence-row done ${ev.result}`}>
            <span>{RESULT_ICON[ev.result]}</span>
            <span>{ev.text}</span>
          </div>
        ))}
        {open &&
          opts.map((o) => (
            <div key={o.id} className="evidence-row">
              <div style={{ flex: 1 }}>
                <strong>{o.label}</strong>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  ⏱ {o.hours} saat · {o.cost > 0 ? fmtMoney(o.cost) : "ücretsiz"}
                  {o.needsLawyer && " · avukat gerekir"}
                  {o.reason && <span style={{ color: "var(--red)" }}> · {o.reason}</span>}
                </div>
              </div>
              <button
                className="small"
                disabled={!o.available || !opened}
                onClick={() => {
                  sfx.click();
                  dispatch({ type: "CASE_EVIDENCE", caseId: c.id, evidenceId: o.id });
                }}
              >
                Topla
              </button>
            </div>
          ))}
        {open && opts.length === 0 && <div className="empty" style={{ padding: 10 }}>Toplanacak delil kalmadı.</div>}
      </div>

      {!open && c.outcomeText && <div className={`verdict ${c.status}`}>{c.outcomeText}</div>}

      <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
        <button onClick={onClose}>Kapat</button>
        {canSettleEarly && (
          <button
            className="success"
            onClick={() => {
              sfx.cash();
              dispatch({ type: "CASE_SETTLE_EARLY", caseId: c.id });
            }}
          >
            🤝 Erken uzlaş ({c.kind === "senet" ? "+" : ""}
            {fmtMoney(settle)})
          </button>
        )}
        {open && opened && isDay && (
          <button
            className="primary"
            onClick={() => {
              sfx.gavel();
              setInHearing(true);
            }}
          >
            ⚖️ Duruşmaya gir
          </button>
        )}
      </div>
    </Modal>
  );
}
