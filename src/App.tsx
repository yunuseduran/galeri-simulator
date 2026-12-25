import { useEffect, useRef, useState } from "react";
import { TOUR_STEPS, TourCard } from "./components/Tour";
import { useGame } from "./game/state";
import { currentUser } from "./game/auth";
import type { FacilityKey } from "./game/facilities";
import { Login } from "./components/Login";
import { NewGame } from "./components/NewGame";
import { TopBar } from "./components/TopBar";
import { Hub3D, type FlyTarget, type Hub3DHandle, type PanelKey } from "./components/Hub3D";
import { Showroom } from "./components/Showroom";
import { Market } from "./components/Market";
import { Workshop } from "./components/Workshop";
import { Customers } from "./components/Customers";
import { Facilities } from "./components/Facilities";
import { Office } from "./components/Office";
import { Lawyer } from "./components/Lawyer";
import { Exchange } from "./components/Exchange";
import { ExportOffice } from "./components/ExportOffice";
import { League } from "./components/League";
import { Career } from "./components/Career";
import { Ledger } from "./components/Ledger";
import { FxLayer } from "./components/Fx";
import { PromotionModal } from "./components/league/Promotion";
import { startDuelWatcher, useMyTrophies } from "./game/compete";
import { tierOf } from "./game/tiers";
import { onReminderTap, syncReminders } from "./game/notify";
import { peekPendingInvite, takePendingInvite } from "./game/pendingInvite";
import { DailyCoffee } from "./components/DailyCoffee";
import { TodayPanel } from "./components/TodayPanel";
import { JoinInvite } from "./components/JoinInvite";
import { bazaarBlock } from "./game/bazaar";
import { sfx } from "./game/sound";

const PANEL_TITLES: Record<PanelKey, string> = {
  galeri: "🏢 Galerim",
  pazar: "🛒 İlan Pazarı",
  tesis: "🏗️ Tesis Yönetimi",
  atolye: "🔧 Atölye",
  musteri: "🧑‍🤝‍🧑 Müşteriler",
  ofis: "🏦 Ofis",
  avukat: "⚖️ Hukuk Bürosu",
  borsa: "📈 Yatırımlar",
  ihracat: "🚢 İhracat Ofisi",
  lig: "🏆 Lig",
  kariyer: "🎖️ Kariyer",
  defter: "📜 Defter",
};

/** Panel açılınca kameranın uçacağı yer */
function flyTargetFor(panel: PanelKey, facility?: FacilityKey): FlyTarget {
  if (facility) return facility;
  switch (panel) {
    case "galeri":
      return "showroom";
    case "atolye":
      return "atolye";
    case "tesis":
      return "showroom";
    case "pazar":
      return "pazar";
    case "lig":
      return "lig";
    case "ofis":
      return "ofis";
    case "avukat":
      return "avukat";
    case "borsa":
      return "borsa";
    case "ihracat":
      return "ihracat";
    case "musteri":
      return "musteri";
    default:
      return "overview";
  }
}

export default function App() {
  const { state } = useGame();
  const [panel, setPanel] = useState<PanelKey | null>(null);
  const [facilitySel, setFacilitySel] = useState<FacilityKey>("showroom");
  /** "Bugün" listesinden gelindiyse açılacak sekme */
  const [panelTab, setPanelTab] = useState<string | undefined>();
  const openRef = useRef<(p: PanelKey, facility?: FacilityKey, tab?: string) => void>(() => {});
  const [flying, setFlying] = useState(false);
  const hubRef = useRef<Hub3DHandle>(null);
  const user = currentUser();
  const panelRef = useRef<PanelKey | null>(null);
  panelRef.current = panel;
  const [tour, setTour] = useState<number | null>(null);
  const trophies = useMyTrophies();
  const [invite, setInvite] = useState<string | null>(null);

  // davet linkiyle gelindiyse: oturum ve oyun hazır olunca katılma penceresi
  useEffect(() => {
    const check = () => {
      if (user && state.started && peekPendingInvite()) setInvite(takePendingInvite());
    };
    check();
    window.addEventListener("galeri-invite", check);
    return () => window.removeEventListener("galeri-invite", check);
  }, [user, state.started]);

  // Baron yolu hatırlatmaları: ilk gün izin sorulmaz; oyuna her dönüşte ileri alınır
  const remind = !!user && state.started && state.day >= 2;
  useEffect(() => {
    if (!remind) return;
    const sync = () => {
      if (document.visibilityState === "visible") void syncReminders(trophies);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [remind, trophies]);
  useEffect(() => {
    if (!user || !state.started) return;
    return onReminderTap(() => openRef.current("lig"));
  }, [user, state.started]);

  // kapışma sonuçları arka planda izlenir ve bildirilir
  useEffect(() => (user && state.started ? startDuelWatcher() : undefined), [user, state.started]);
  const tourKey = `galeri-sim-tour-done::${user ?? ""}`;

  // Üst bardaki "Turu Başlat" tuşu olay yayar
  useEffect(() => {
    const h = () => {
      setPanel(null);
      setTour(0);
    };
    window.addEventListener("galeri-start-tour", h);
    return () => window.removeEventListener("galeri-start-tour", h);
  }, []);

  // Yeni oyuncu için ilk açılışta tur kendiliğinden başlar
  useEffect(() => {
    if (!state.started || !user) return;
    let done = false;
    try {
      done = localStorage.getItem(tourKey) === "1";
    } catch {
      done = true;
    }
    if (done) return;
    const t = window.setTimeout(() => setTour(0), 1800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.started, user]);

  // Başka bileşenler (ör. günü bitir penceresi) ekran açtırabilir
  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ panel: PanelKey; tab?: string }>).detail;
      if (d?.panel) openRef.current(d.panel, undefined, d.tab);
    };
    window.addEventListener("galeri-open", h);
    return () => window.removeEventListener("galeri-open", h);
  }, []);

  // Esc: açık ekranı kapatır, yoksa turu bırakır
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (document.querySelector(".modal-overlay")) return; // modalı kendi tuşu kapatır
      if (document.querySelector(".drive-full")) return; // sürüş yarıda kesilmesin (teslimat ve kaza cezası kaybolurdu)
      if (panelRef.current) {
        setPanel(null);
        hubRef.current?.flyTo("overview");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Tur adımı değişince kamera o binaya uçar
  useEffect(() => {
    if (tour === null) return;
    hubRef.current?.flyTo(TOUR_STEPS[tour].fly);
  }, [tour]);

  function endTour() {
    try {
      localStorage.setItem(tourKey, "1");
    } catch {
      /* depolama kapalı olabilir */
    }
    setTour(null);
    hubRef.current?.flyTo("overview");
  }

  if (!user) {
    return (
      <div className="app">
        <Login onAuthed={() => window.location.reload()} />
      </div>
    );
  }

  if (!state.started) {
    return (
      <div className="app">
        <NewGame />
      </div>
    );
  }

  const unpaid = (state.tax.due ? 1 : 0) + (state.card?.statement ? 1 : 0);
  const jobCount = state.jobs.length;
  const customerCount = state.customers.length;

  /** Önce kamera oraya uçar, sonra ekran açılır (mobil oyun geçişi) */
  function openPanel(p: PanelKey, facility?: FacilityKey, tab?: string) {
    setPanelTab(tab);
    if (facility) setFacilitySel(facility);
    hubRef.current?.flyTo(flyTargetFor(p, facility));
    setFlying(true);
    setPanel(null);
    window.setTimeout(() => {
      setPanel(p);
      setFlying(false);
    }, 520);
  }

  openRef.current = openPanel;

  function closePanel() {
    setPanel(null);
    // Tur sürüyorsa kamera o adımın binasına dönsün
    hubRef.current?.flyTo(tour !== null ? TOUR_STEPS[tour].fly : "overview");
  }

  const dock: { key: PanelKey; emoji: string; label: string; badge?: string; badgeBg?: string }[] = [
    {
      key: "galeri",
      emoji: "🏢",
      label: "Galerim",
      badge: state.inventory.length > 0 ? String(state.inventory.length) : undefined,
      badgeBg: "var(--blue)",
    },
    {
      key: "pazar",
      emoji: "🛒",
      label: "İlanlar",
      // hafta sonu oto pazarı açık
      badge: bazaarBlock(state) === null ? "Pazar" : undefined,
      badgeBg: "var(--red)",
    },
    { key: "tesis", emoji: "🏗️", label: "Tesis" },
    {
      key: "atolye",
      emoji: "🔧",
      label: "Atölye",
      badge: jobCount > 0 ? String(jobCount) : undefined,
      badgeBg: "var(--accent)",
    },
    {
      key: "musteri",
      emoji: "🧑‍🤝‍🧑",
      label: "Müşteri",
      badge: customerCount > 0 ? String(customerCount) : undefined,
      badgeBg: "var(--red)",
    },
    {
      key: "ofis",
      emoji: "🏦",
      label: "Ofis",
      // ödenecek vergi ve kart ekstresi; yoksa kredi sayısı
      badge: unpaid > 0 ? "Öde" : state.loans.length > 0 ? String(state.loans.length) : undefined,
      badgeBg: unpaid > 0 ? "var(--red)" : "var(--accent)",
    },
    {
      key: "avukat",
      emoji: "⚖️",
      label: "Avukat",
      badge: (() => {
        // Bugün/yarın duruşması olan dosyalar; yoksa açık dosyalar ve kısa yoldaki sorunlar
        const open = (state.cases ?? []).filter((c) => c.status === "acik");
        const soon = open.filter((c) => c.openedDay <= state.day && c.hearingDay <= state.day + 1).length;
        if (soon > 0) return String(soon);
        const n =
          open.length +
          state.notes.filter((x) => x.status === "gecikmis" && !open.some((c) => c.noteId === x.id)).length +
          state.inventory.filter((o) => o.legal && o.legalDeadline !== undefined).length;
        return n > 0 ? String(n) : undefined;
      })(),
      badgeBg: "var(--red)",
    },
    { key: "borsa", emoji: "📈", label: "Yatırım" },
    {
      key: "ihracat",
      emoji: "🚢",
      label: "İhracat",
      badge: state.exports.length > 0 ? String(state.exports.length) : undefined,
      badgeBg: "var(--blue)",
    },
    {
      key: "lig",
      emoji: "🏆",
      label: "Lig",
      badge: trophies === null ? undefined : tierOf(trophies).short,
      badgeBg: trophies !== null && trophies >= 1800 ? "#8a6508" : "var(--blue)",
    },
    { key: "kariyer", emoji: "🎖️", label: "Kariyer", badge: `Lv${state.level}`, badgeBg: "var(--green)" },
    { key: "defter", emoji: "📜", label: "Defter" },
  ];

  return (
    <div className="game-root">
      {/* 3D dünya tam ekran */}
      <div className="hub-full">
        <Hub3D ref={hubRef} onOpen={openPanel} paused={panel !== null} />
      </div>

      {/* Üst HUD: kasa, gün, itibar... sahnenin içinde */}
      <div className="hud-top">
        <TopBar />
      </div>

      {/* Alt HUD: oyun tuşları sahnenin içinde */}
      <div className="hud-dock hud-dock--overlay">
        {dock.map((d) => (
          <button
            key={d.key}
            className={
              "hud-btn" +
              (panel === d.key ? " active" : "") +
              (tour !== null && !panel && TOUR_STEPS[tour].panel === d.key ? " tour-pulse" : "")
            }
            onClick={() => {
              sfx.click();
              if (panel === d.key) closePanel();
              else openPanel(d.key);
            }}
          >
            <span className="hud-emoji">{d.emoji}</span>
            <span className="hud-label">{d.label}</span>
            {d.badge && (
              <span className="badge" style={{ background: d.badgeBg }}>
                {d.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {!panel && !flying && state.day <= 3 && (
        <div className="hub-hint hub-hint--top">
          🖱️ Sürükle: döndür · Tekerlek/iki parmak: yakınlaş · Binalara ve müşterilere dokun
        </div>
      )}

      {tour !== null && !panel && !flying && (
        <TourCard
          step={TOUR_STEPS[tour]}
          index={tour}
          onPrev={() => setTour(Math.max(0, tour - 1))}
          onNext={() => (tour >= TOUR_STEPS.length - 1 ? endTour() : setTour(tour + 1))}
          onSkip={endTour}
          onOpenPanel={() => {
            const p = TOUR_STEPS[tour].panel;
            if (p) openPanel(p);
          }}
        />
      )}

      {tour === null && !panel && !flying && (
        <TodayPanel
          trophies={trophies}
          onOpen={(i) => {
            sfx.click();
            openPanel(i.panel!, undefined, i.tab);
          }}
        />
      )}

      {flying && <div className="fly-veil" />}

      {/* Ekran: kamera vardığı yerde, sahnenin üstünde mobil oyun ekranı gibi açılır */}
      {panel && (
        <div className="screen-overlay" onMouseDown={(e) => e.target === e.currentTarget && closePanel()}>
          <div className="screen-card">
            <div className="panel-head">
              <strong>{PANEL_TITLES[panel]}</strong>
              <button className="small" onClick={closePanel}>
                ✖ Kapat
              </button>
            </div>
            <div className="panel-body">
              {panel === "galeri" && <Showroom />}
              {panel === "tesis" && <Facilities key={facilitySel} initialSelected={facilitySel} initialTab={panelTab} />}
              {panel === "pazar" && <Market initialTab={panelTab} />}
              {panel === "atolye" && <Workshop />}
              {panel === "musteri" && <Customers />}
              {panel === "ofis" && <Office initialTab={panelTab} />}
              {panel === "avukat" && <Lawyer />}
              {panel === "borsa" && <Exchange initialTab={panelTab} />}
              {panel === "ihracat" && <ExportOffice />}
              {panel === "lig" && <League initialTab={panelTab} />}
              {panel === "kariyer" && <Career />}
              {panel === "defter" && <Ledger />}
            </div>
          </div>
        </div>
      )}

      {invite && (
        <JoinInvite
          code={invite}
          onClose={(joined) => {
            setInvite(null);
            if (joined) {
              sessionStorage.setItem("galeri-league-tab", "private");
              openPanel("lig");
            }
          }}
        />
      )}

      <FxLayer />
      <PromotionModal trophies={trophies} />
      <DailyCoffee gameDay={state.day} idle={tour === null && !panel && !flying && !invite} />
    </div>
  );
}
