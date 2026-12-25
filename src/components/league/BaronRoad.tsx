import { useEffect, useState } from "react";
import { baronRoad, ROAD_STOPS } from "../../game/baron";
import { tierLeague } from "../../game/cloud";
import { BARON_AT, TIER_EMOJI, tierOf } from "../../game/tiers";

/** Lig ekranının başında: Baron olmaya ne kaldığı ve şu anki Baronlar */
export function BaronRoad({ trophies, onDuel }: { trophies: number; onDuel?: () => void }) {
  const road = baronRoad(trophies);
  const here = tierOf(trophies).group;
  const [barons, setBarons] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    void tierLeague(BARON_AT, null).then((r) => alive && r && setBarons(r.map((x) => x.username)));
    return () => {
      alive = false;
    };
  }, [trophies]);

  return (
    <section className="card baron-road" aria-label="Baron yolu">
      <div className="row between">
        <div>
          <h3>{road.baron ? "👑 Baronsun!" : "👑 Baron yolu"}</h3>
          <div className="sub" style={{ margin: 0 }}>
            {road.baron
              ? `Tahtını koru: ${BARON_AT.toLocaleString("tr-TR")} kupanın altına düşersen Baronluk gider.`
              : `Baron olmana ${road.left.toLocaleString("tr-TR")} kupa kaldı (${road.wins} galibiyet).`}
          </div>
        </div>
        {onDuel && (
          <button className="primary" onClick={onDuel}>
            ⚔️ Kapışmaya git
          </button>
        )}
      </div>
      <div className="baron-track" aria-hidden>
        <div className="baron-fill" style={{ width: `${road.pct}%` }} />
      </div>
      <ol className="baron-stops">
        {ROAD_STOPS.map((s) => (
          <li key={s.group} className={(trophies >= s.at ? "done" : "") + (here === s.group ? " here" : "")}>
            <span aria-hidden>{TIER_EMOJI[s.group]}</span> {s.group}
            <small>{s.at.toLocaleString("tr-TR")}</small>
          </li>
        ))}
      </ol>
      {barons && (
        <div className="sub" style={{ margin: 0 }}>
          {barons.length === 0
            ? "Henüz kimse Baron olamadı. İlk Baron sen ol!"
            : `Şu anki Baronlar: ${barons.slice(0, 5).join(", ")}${barons.length > 5 ? ` ve ${barons.length - 5} kişi daha` : ""}`}
        </div>
      )}
    </section>
  );
}
