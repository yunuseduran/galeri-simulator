import { useMemo, useState } from "react";
import { hearingChoices, judgeOpening, lawyerLevel, settlementAmount, winChance } from "../../game/cases";
import { fmtMoney, useGame } from "../../game/state";
import { sfx } from "../../game/sound";
import { Modal } from "../ui";
import { StrengthBar } from "./CaseDetail";

export function Hearing({ caseId, onClose, onDone }: { caseId: string; onClose: () => void; onDone: () => void }) {
  const { state, dispatch } = useGame();
  const c = state.cases.find((x) => x.id === caseId);
  const opening = useMemo(() => judgeOpening(Math.random), []);
  const [submitted, setSubmitted] = useState(false);
  if (!c) return null;

  const closed = c.status !== "acik";
  const showOdds = lawyerLevel(state) >= 3;
  const settle = settlementAmount(state, c);

  if (submitted && closed) {
    const won = c.status === "kazanildi";
    return (
      <Modal title="🏛️ Karar" onClose={onDone}>
        <div className={`verdict ${c.status}`}>
          <div style={{ fontSize: 28, marginBottom: 6 }}>{won ? "🎉" : c.status === "uzlasildi" ? "🤝" : "😞"}</div>
          {c.outcomeText}
        </div>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
          <button className="primary" onClick={onDone}>
            Tamam
          </button>
        </div>
      </Modal>
    );
  }

  const hint = (id: string): string | null => {
    if (!showOdds) return null;
    if (id === "itiraz") return `tahmini kazanma şansı %${Math.round(winChance(c, "itiraz") * 100)}`;
    if (id === "uzlas") return c.kind === "senet" ? `${fmtMoney(settle)} tahsil` : `${fmtMoney(settle)} ödenir`;
    return "dosyayı güçlendirmek için 2 gün kazanırsın";
  };

  return (
    <Modal title={`🏛️ Duruşma — ${c.carLabel}`} onClose={onClose}>
      <div className="judge-line">👨‍⚖️ {opening}</div>
      <StrengthBar c={c} />
      <div className="hearing-choices">
        {hearingChoices(c, state.day).map((ch) => {
          const tooPoor = ch.id === "uzlas" && c.kind !== "senet" && state.money < settle;
          return (
            <button
              key={ch.id}
              className={ch.id === "itiraz" ? "primary" : ch.id === "uzlas" ? "success" : ""}
              disabled={!ch.available || tooPoor}
              onClick={() => {
                if (ch.id === "ertele") {
                  sfx.click();
                  dispatch({ type: "CASE_HEARING", caseId: c.id, choice: "ertele" });
                  onClose();
                  return;
                }
                sfx.gavel();
                setSubmitted(true);
                dispatch({ type: "CASE_HEARING", caseId: c.id, choice: ch.id });
              }}
            >
              <span>{ch.label}</span>
              {hint(ch.id) && <small>{hint(ch.id)}</small>}
              {tooPoor && <small>kasada yeterli para yok</small>}
            </button>
          );
        })}
      </div>
      {!showOdds && (
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 8 }}>
          Deneyimli bir avukat (3. seviye) seçimlerin olası sonucunu önceden söyler.
        </div>
      )}
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 10 }}>
        <button onClick={onClose}>Geri</button>
      </div>
    </Modal>
  );
}
