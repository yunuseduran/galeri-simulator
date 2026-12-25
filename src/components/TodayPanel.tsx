import { useState } from "react";
import { baronRoad } from "../game/baron";
import { useGame } from "../game/state";
import { todayItems, type TodayItem } from "../game/today";
import { sfx } from "../game/sound";

const KEY = "galeri-today-open";

function initialOpen(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v === "1";
  } catch {
    /* depolama kapalı olabilir */
  }
  return window.innerWidth >= 560; // dikey telefonda küçük başlar
}

/** Şehrin üstünde açılır-kapanır "Bugün" listesi */
export function TodayPanel({ onOpen, trophies }: { onOpen: (i: TodayItem) => void; trophies: number | null }) {
  const { state } = useGame();
  const [open, setOpen] = useState(initialOpen);
  const items = todayItems(state);
  const road = trophies === null ? null : baronRoad(trophies);
  const urgent = items.filter((i) => i.level === "acil").length;
  const jobs = items.filter((i) => i.key !== "oneri").length;

  function toggle() {
    sfx.click();
    setOpen(!open);
    try {
      localStorage.setItem(KEY, open ? "0" : "1");
    } catch {
      /* önemli değil */
    }
  }

  return (
    <section className={`today-panel${open ? " open" : ""}`} aria-label="Bugün yapılacaklar">
      <button className="today-head" aria-expanded={open} onClick={toggle}>
        <span>📋 Bugün</span>
        {jobs > 0 && <span className={`today-count${urgent ? " acil" : ""}`}>{jobs}</span>}
        <span aria-hidden>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <ul>
          {items.map((i) => (
            <li key={i.key}>
              <button className={`today-item ${i.level}`} disabled={!i.panel} onClick={() => onOpen(i)}>
                <span aria-hidden>{i.icon}</span>
                <span className="t">
                  {i.level === "acil" && <span className="sr-only">Acil: </span>}
                  {i.text}
                </span>
                {i.panel && <span aria-hidden>›</span>}
              </button>
            </li>
          ))}
          {road && (
            <li>
              <button
                className="today-item baron"
                onClick={() => onOpen({ key: "baron", level: "firsat", icon: "👑", text: "", panel: "lig", tab: "duels" })}
              >
                <span aria-hidden>👑</span>
                <span className="t">
                  {road.baron ? "Baronsun, tahtını koru" : `Baron olmana ${road.left.toLocaleString("tr-TR")} kupa`}
                  <span className="today-road" aria-hidden>
                    <span style={{ width: `${road.pct}%` }} />
                  </span>
                </span>
                <span aria-hidden>›</span>
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
