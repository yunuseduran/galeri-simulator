import { useEffect, useState } from "react";
import { joinLeague, previewLeague } from "../game/compete";
import { Modal } from "./ui";

/** Davet linkiyle gelince: lig önizlemesi ve tek dokunuşla katılma */
export function JoinInvite({ code, onClose }: { code: string; onClose: (joined: boolean) => void }) {
  const [info, setInfo] = useState<{ name: string; members: number; full: boolean; member: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void previewLeague(code).then((r) => (r.ok ? setInfo(r.value) : setError(r.error)));
  }, [code]);

  async function join() {
    setBusy(true);
    const r = await joinLeague(code);
    setBusy(false);
    if (r.ok) onClose(true);
    else setError(r.error);
  }

  return (
    <Modal title="🏁 Lige davet" onClose={() => onClose(false)}>
      {!info && !error && <p>Lig bilgisi alınıyor…</p>}
      {info && (
        <>
          <p style={{ fontSize: 15 }}>
            <strong>{info.name}</strong> ligine davet edildin.
            <br />
            <span style={{ color: "var(--muted)" }}>
              {info.members}/12 üye · Kod: {code}
            </span>
          </p>
          {info.member && <p>Zaten bu ligin üyesisin.</p>}
          {info.full && !info.member && <p style={{ color: "var(--red)" }}>Bu lig dolu.</p>}
        </>
      )}
      {error && <p style={{ color: "var(--red)" }}>{error}</p>}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button onClick={() => onClose(false)}>Vazgeç</button>
        {info && !info.member && !info.full && (
          <button className="primary" disabled={busy} onClick={join}>
            {busy ? "⏳" : "✅ Katıl"}
          </button>
        )}
      </div>
    </Modal>
  );
}
