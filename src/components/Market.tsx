import { canSpend } from "../game/finance";
import { useDeferredValue, useMemo, useState } from "react";
import type { Listing } from "../types";
import { cityByPlate, roadDistance } from "../data/cities";
import { LEGAL_LABELS } from "../types";
import { LUXURY_UNLOCK_MONEY } from "../game/carFactory";
import {
  expertiseCostFor,
  legalCost,
  LEGAL_CHECK_COST,
  fmtMoney,
  transportFor,
  travelCostFor,
  travelHours,
  useGame,
} from "../game/state";
import {
  sellerRespond,
  startSellerNego,
  type NegoResult,
  type SellerNegoState,
} from "../game/negotiation";
import { hasBranch } from "../game/company";
import { CarPhoto } from "./CarPhoto";
import { CarSpecs } from "./CarSpecs";
import { PriceNudges } from "./PriceNudges";
import { ChatBox, MoneyInput } from "./ui";
import { TestDrive3D } from "./TestDrive3D";
import { sfx } from "../game/sound";
import { travelCostMultiplier } from "../game/facilities";
import { EMPTY_QUERY, filterListings, isFiltering, MAX_FAVS } from "../game/listingSearch";
import { AuctionBanner } from "./Auction";
import { Bazaar, BazaarCard } from "./Bazaar";
import { ListingSearch } from "./ListingSearch";
import { CarPlate } from "./Plates";
import { MarketScene } from "./scenes/TabScenes";

const MOOD_LABELS = { acil: "🔥 Acil satılık", normal: "Satılık", sabirli: "💎 Sahibi acelesiz" };

/**
 * İlan pazarı — mobil oyun tarzı: ilanlar yatay kaydırılan raflarda,
 * karta dokununca ekran içinde kayarak detaya geçilir (modal yok).
 */
export function Market({ initialTab }: { initialTab?: string }) {
  const { state } = useGame();
  const [openId, setOpenId] = useState<string | null>(null);
  const [bazaar, setBazaar] = useState(initialTab === "pazar");
  const [query, setQuery] = useState(EMPTY_QUERY);
  const [limit, setLimit] = useState(40);
  const lazyQuery = useDeferredValue(query);
  const filtering = isFiltering(lazyQuery);
  // pazar araçları oto pazarı ekranında gösterilir
  const listings = useMemo(() => state.listings.filter((l) => !l.bazaar), [state.listings]);
  const found = useMemo(
    () => (filtering ? filterListings({ ...state, listings }, lazyQuery) : []),
    [filtering, lazyQuery, listings, state.currentCity, state.day, state.money]
  );

  const shelves = useMemo(() => {
    const withKm = listings.map((l) => ({
      l,
      km: roadDistance(state.currentCity, l.cityPlate),
    }));
    const sortFn = (a: { km: number; l: Listing }, b: { km: number; l: Listing }) =>
      a.km - b.km || a.l.askingPrice - b.l.askingPrice;
    const here = withKm.filter((x) => x.km === 0).sort(sortFn);
    const near = withKm.filter((x) => x.km > 0 && x.km <= 300).sort(sortFn);
    const far = withKm.filter((x) => x.km > 300).sort(sortFn);
    const hot = withKm.filter((x) => x.l.sellerMood === "acil").sort(sortFn);
    const premium = withKm.filter((x) => x.l.car.segment === "ust" && !!x.l.car.chassis).sort(sortFn);
    const luxury = withKm.filter((x) => x.l.car.segment === "luks").sort(sortFn);
    return [
      {
        key: "luks",
        title: "👑 Lüks galeri — 10 milyon ₺ üstü",
        items: luxury,
        note:
          state.money >= LUXURY_UNLOCK_MONEY || luxury.length > 0
            ? "Porsche, Bentley, Maybach, Ferrari… yalnızca büyük sermayeliler için"
            : `Kasanız ${(LUXURY_UNLOCK_MONEY / 1_000_000).toFixed(0)} milyon ₺'yi aşınca açılır`,
      },
      { key: "premium", title: "💎 Üst segment — kasa kodlu araçlar", items: premium, note: "BMW G20/G30, Mercedes W206/G-Kasa, Audi B9…" },
      { key: "hot", title: "🔥 Fırsat rafı — acil satılıklar", items: hot, note: "Sahibi acele ediyor, pazarlık payı yüksek" },
      { key: "here", title: `📍 Bulunduğun il — ${cityByPlate(state.currentCity).name}`, items: here, note: "Hemen inceleyip pazarlığa oturabilirsin" },
      { key: "near", title: "🚗 Yakın iller (≤300 km)", items: near, note: "Kısa yol, düşük masraf" },
      { key: "far", title: "🗺️ Uzak iller", items: far, note: "Uzun yol ama bazen en iyi fiyatlar burada" },
    ];
  }, [listings, state.currentCity, state.money >= LUXURY_UNLOCK_MONEY]);

  const open = openId ? state.listings.find((l) => l.id === openId) ?? null : null;

  if (open) {
    return (
      <div className="subview">
        <button className="small back-btn" onClick={() => setOpenId(null)}>
          {open.bazaar ? "← Oto Pazarına Dön" : "← İlanlara Dön"}
        </button>
        <ListingDetail listing={open} onClose={() => setOpenId(null)} />
      </div>
    );
  }

  if (bazaar) {
    return (
      <div className="subview">
        <button className="small back-btn" onClick={() => setBazaar(false)}>
          ← İlanlara Dön
        </button>
        <Bazaar onListing={(l) => setOpenId(l.id)} />
      </div>
    );
  }

  return (
    <div className="subview">
      <div className="card scene-banner" style={{ padding: 8, marginBottom: 12 }}>
        <MarketScene />
      </div>
      <BazaarCard onOpen={() => setBazaar(true)} />
      <AuctionBanner />
      <ListingSearch
        query={query}
        listings={listings}
        count={filtering ? found.length : listings.length}
        onChange={(q) => {
          setQuery(q);
          setLimit(40);
        }}
      />

      {filtering && (
        <>
          {found.length === 0 && (
            <div className="empty">
              {lazyQuery.quick.includes("favori")
                ? "Favorin yok. Beğendiğin ilanda ☆ işaretine dokun."
                : "Bu aramaya uyan ilan yok. Süzgeçleri azaltmayı dene."}
            </div>
          )}
          <div className="market-grid">
            {found.slice(0, limit).map(({ l, km }) => (
              <ShelfCard key={l.id} listing={l} km={km} onOpen={() => { sfx.click(); setOpenId(l.id); }} />
            ))}
          </div>
          {found.length > limit && (
            <button style={{ width: "100%", minHeight: 44 }} onClick={() => setLimit(limit + 40)}>
              Daha fazla göster ({found.length - limit})
            </button>
          )}
        </>
      )}

      {!filtering && shelves.map((s) => (
        <div className="shelf" key={s.key}>
          <div className="shelf-head">
            <strong>{s.title}</strong>
            <span>
              {s.items.length > 0
                ? `${s.items.length} araç${s.items.length > 30 ? " (en yakın 30'u gösteriliyor)" : ""} · ${s.note}`
                : "boş"}
            </span>
          </div>
          {s.items.length === 0 ? (
            <div className="shelf-empty">
              {s.key === "luks" ? `🔒 ${s.note}.` : "Bu rafta şu an araç yok."}
            </div>
          ) : (
            <div className="shelf-row">
              {s.items.slice(0, 30).map(({ l, km }) => (
                <ShelfCard key={l.id} listing={l} km={km} onOpen={() => { sfx.click(); setOpenId(l.id); }} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function ShelfCard({ listing, km, onOpen }: { listing: Listing; km: number; onOpen: () => void }) {
  const city = cityByPlate(listing.cityPlate);
  const car = listing.car;
  const moodClass = listing.sellerMood === "acil" ? "red" : listing.sellerMood === "sabirli" ? "blue" : "";
  return (
    <div className="shelf-card" onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()} role="button" tabIndex={0}>
      <FavButton listing={listing} />
      <CarPhoto car={car} variant="thumb" />
      <div className="shelf-title">
        {car.year} {car.brand} {car.model}
        {car.chassis && <span style={{ color: "var(--accent2)" }}> · {car.chassis}</span>}
      </div>
      <div className="shelf-sub">
        📍 {city.name} {km > 0 ? `· ${km} km` : "· buradasın"}
      </div>
      <div className="row" style={{ gap: 4, marginTop: 4 }}>
        <span className="tag">{Math.round(car.km / 1000)}k km</span>
        <span className={"tag " + moodClass}>{MOOD_LABELS[listing.sellerMood]}</span>
        {listing.walkIn && <span className="tag green">🏠 Galerinde</span>}
      </div>
      <div className="row" style={{ gap: 4, marginTop: 4 }}>
        {listing.expertised && <span className="tag green">🔍</span>}
        {listing.testDriven && <span className="tag green">🛞</span>}
      </div>
      <div className="shelf-price">
        {listing.firstPrice && <s>{fmtMoney(listing.firstPrice)}</s>}
        {fmtMoney(listing.askingPrice)}
      </div>
    </div>
  );
}

function FavButton({ listing }: { listing: Listing }) {
  const { state, dispatch } = useGame();
  const full = !listing.fav && state.listings.filter((l) => l.fav).length >= MAX_FAVS;
  return (
    <button
      className={`fav-btn${listing.fav ? " on" : ""}`}
      aria-label={listing.fav ? "Favoriden çıkar" : "Favoriye ekle"}
      aria-pressed={!!listing.fav}
      title={full ? `En çok ${MAX_FAVS} favori` : undefined}
      disabled={full}
      onClick={(e) => {
        e.stopPropagation();
        dispatch({ type: "TOGGLE_FAV", listingId: listing.id });
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {listing.fav ? "★" : "☆"}
    </button>
  );
}

type Bubble = { who: "me" | "them"; text: string };

export function ListingDetail({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const car = listing.car;
  const city = cityByPlate(listing.cityPlate);
  const home = cityByPlate(state.homeCity);
  // şubenin ilindeki araca gitmeden bakılır (sürmek için gitmek gerekir)
  const present = state.currentCity === listing.cityPlate;
  const remote = !present && hasBranch(state, listing.cityPlate);
  const here = present || remote;
  const km = roadDistance(state.currentCity, listing.cityPlate);
  const travelCost = travelCostFor(km, state.level, travelCostMultiplier(state));
  const expCost = expertiseCostFor(state.level);
  const transportKm = roadDistance(listing.cityPlate, state.homeCity);
  const transportCost = transportFor(state, listing.cityPlate);
  const slotFull = state.inventory.length >= state.gallerySlots;

  const [driving, setDriving] = useState(false);
  const [delivering, setDelivering] = useState<number | null>(null); // anlaşılan fiyat
  const [nego, setNego] = useState<SellerNegoState | null>(null);
  const [chat, setChat] = useState<Bubble[]>([]);
  const [offer, setOffer] = useState(listing.askingPrice);
  const [agreed, setAgreed] = useState<number | null>(null);
  const [dead, setDead] = useState(listing.negotiationDead);

  function startNego() {
    setNego(startSellerNego(listing));
    setChat([
      {
        who: "them",
        text: `Hoş geldin! ${car.year} model ${car.brand} ${car.model}. İsteğim ${fmtMoney(listing.askingPrice)}. ${listing.sellerMood === "acil" ? "Acil ihtiyaçtan satıyorum, ona göre konuşalım." : listing.sellerMood === "sabirli" ? "Acelem yok, değerini bilen alsın." : "Pazarlık payı az da olsa var."}`,
      },
    ]);
    setOffer(Math.round((listing.askingPrice * 0.9) / 1000) * 1000);
  }

  function makeOffer() {
    if (!nego || agreed !== null || dead) return;
    sfx.click();
    const myOffer = Math.max(0, Math.round(offer));
    if (myOffer <= 0) return;
    setChat((c) => [...c, { who: "me", text: `Teklifim: ${fmtMoney(myOffer)}` }]);
    const { result, state: ns } = sellerRespond(listing, nego, myOffer);
    setNego(ns);
    handleResult(result);
  }

  function handleResult(r: NegoResult) {
    if (r.type === "accept") {
      sfx.cash();
      setChat((c) => [...c, { who: "them", text: `${r.message} (${fmtMoney(r.price)})` }]);
      setAgreed(r.price);
    } else if (r.type === "counter") {
      setChat((c) => [...c, { who: "them", text: `${r.message} ${fmtMoney(r.price)}` }]);
      setOffer(Math.round((r.price * 0.95) / 1000) * 1000);
    } else if (r.type === "reject") {
      setChat((c) => [...c, { who: "them", text: r.message }]);
    } else {
      sfx.error();
      setChat((c) => [...c, { who: "them", text: r.message }]);
      setDead(true);
      dispatch({ type: "SELLER_WALKAWAY", listingId: listing.id });
    }
  }

  function buyWithTransport(price: number) {
    if (state.money < price + transportCost || slotFull) return;
    sfx.buy();
    dispatch({ type: "BUY", listingId: listing.id, price, deliver: "nakliye" });
    onClose();
  }

  // ---- 3D sürüşler: test sürüşü ya da eve götürme ----
  if (driving) {
    return (
      <div>
        <h3 style={{ marginTop: 0 }}>🛞 Test Sürüşü — {car.brand} {car.model}</h3>
        <TestDrive3D
          car={car}
          onDone={(found, crashed) => {
            dispatch({ type: "TESTDRIVE_DONE", listingId: listing.id, foundFaultIds: found, crashed });
            setDriving(false);
          }}
        />
      </div>
    );
  }
  if (delivering !== null) {
    return (
      <div>
        <h3 style={{ marginTop: 0 }}>
          🏁 {city.name} → {home.name}: {car.brand} {car.model} ile yoldasınız ({transportKm} km)
        </h3>
        <TestDrive3D
          car={car}
          deliveryKm={transportKm}
          homeName={home.name}
          onDone={(found, crashed, brokeDown) => {
            sfx.buy();
            dispatch({
              type: "BUY",
              listingId: listing.id,
              price: delivering,
              deliver: "sur",
              drive: { crashed, brokeDown, foundFaultIds: found },
            });
            onClose();
          }}
        />
      </div>
    );
  }

  const canPay = (price: number, withTransport: boolean) =>
    state.money >= price + (withTransport ? transportCost : 0) && !slotFull;

  return (
    <div>
      <h2 style={{ margin: "6px 0 4px" }}>
        {car.year} {car.brand} {car.model}
        {car.chassis && <span style={{ color: "var(--accent2)" }}> ({car.chassis})</span>}
      </h2>
      <div className="sub" style={{ color: "var(--muted)", marginBottom: 10 }}>
        📍 {city.name} · Satıcı: {listing.sellerName} (
        {listing.sellerType === "sahibinden" ? "Sahibinden" : "Galeriden"}) · {MOOD_LABELS[listing.sellerMood]}
      </div>

      <div className="row" style={{ marginBottom: 8 }}>
        <CarPlate car={car} city={listing.cityPlate} />
      </div>
      <CarSpecs car={car} fullInfo={listing.expertised} declaredHonest={listing.honest} />

      {listing.legalChecked && (
        <div
          className="card"
          style={{ marginTop: 8, borderColor: listing.legal ? "var(--red)" : "var(--green)" }}
        >
          ⚖️ Hukuki sorgu sonucu:{" "}
          {listing.legal ? (
            <strong style={{ color: "var(--red)" }}>
              {LEGAL_LABELS[listing.legal]}! Alırsanız 3 gün içinde Avukat sekmesinden çözmelisiniz
              (uzlaşma ya da dava), yoksa araç icradan alınır.
            </strong>
          ) : (
            <strong style={{ color: "var(--green)" }}>Temiz — haciz/rehin/evrak sorunu yok.</strong>
          )}
        </div>
      )}

      <div className="row between" style={{ margin: "12px 0" }}>
        <span className="price">
          İstenen: {fmtMoney(listing.askingPrice)}
          {listing.firstPrice && <s className="old-price">{fmtMoney(listing.firstPrice)}</s>}
        </span>
        {transportKm > 0 && (
          <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
            Nakliye ({transportKm} km): ~{fmtMoney(transportCost)} — ya da kendin sür, bedava
          </span>
        )}
      </div>

      {!here && (
        <div className="card" style={{ background: "var(--bg2)", marginBottom: 10 }}>
          <div className="row between">
            <span style={{ fontSize: 13.5 }}>
              Aracı incelemek, sürmek ve pazarlık etmek için <strong>{city.name}</strong> iline
              gitmelisiniz. ({km} km, ~{travelHours(km)} saat, {fmtMoney(travelCost)})
            </span>
            <button
              className="primary"
              disabled={!canSpend(state, travelCost)}
              onClick={() => dispatch({ type: "TRAVEL", plate: listing.cityPlate })}
            >
              🚗 Yola Çık: {city.name}
            </button>
          </div>
        </div>
      )}

      {here && (
        <>
          {remote && <div className="hint">🏢 {city.name} şuben aracı senin adına inceliyor. Test sürüşü için oraya gitmelisin.</div>}
          <div className="row" style={{ marginBottom: 10 }}>
            <button
              disabled={listing.expertised || !canSpend(state, expCost)}
              onClick={() => dispatch({ type: "EXPERTISE", listingId: listing.id })}
            >
              🔍 Ekspertiz ({fmtMoney(expCost)}, 1 saat)
            </button>
            {!listing.bazaar && <button
              disabled={listing.legalChecked || !canSpend(state, legalCost(state, LEGAL_CHECK_COST))}
              onClick={() => dispatch({ type: "LEGAL_CHECK", listingId: listing.id })}
            >
              ⚖️ Hukuki Sorgu ({fmtMoney(legalCost(state, LEGAL_CHECK_COST))})
            </button>}
            {!listing.bazaar && !remote && <button disabled={dead} onClick={() => setDriving(true)}>
              🛞 Test Sürüşü (3D)
            </button>}
            {!nego && !dead && (
              <button className="primary" onClick={startNego}>
                💬 Pazarlığa Otur
              </button>
            )}
          </div>

          {dead && (
            <div className="card" style={{ borderColor: "var(--red)", marginBottom: 10 }}>
              😤 Satıcı sizinle pazarlığı kesti. Bu araç artık size satılmaz.
            </div>
          )}

          {nego && !dead && (
            <div className="nego-layout">
              <ChatBox dep={chat.length}>
                {chat.map((b, i) => (
                  <div key={i} className={`bubble ${b.who}`}>
                    {b.text}
                  </div>
                ))}
              </ChatBox>

              {agreed === null ? (
                <>
                  <div className="row">
                    <MoneyInput value={offer} onChange={setOffer} style={{ width: 160 }} onEnter={makeOffer} ariaLabel="Teklifiniz" />
                    <button className="primary" onClick={makeOffer} disabled={offer <= 0}>
                      Teklif Ver
                    </button>
                    <button
                      className="success"
                      disabled={state.money < nego.lastCounter || slotFull}
                      onClick={() => {
                        sfx.cash();
                        setAgreed(nego.lastCounter);
                        setChat((c) => [...c, { who: "me", text: `Tamam, ${fmtMoney(nego.lastCounter)} olsun.` }]);
                      }}
                    >
                      {fmtMoney(nego.lastCounter)} kabul et
                    </button>
                  </div>
                  <PriceNudges value={offer} onChange={setOffer} />
                </>
              ) : (
                <div className="card" style={{ borderColor: "var(--green)", marginTop: 8 }}>
                  <strong style={{ color: "var(--green)" }}>
                    🤝 {fmtMoney(agreed)} fiyatta anlaştınız! Aracı galeriye nasıl götürelim?
                  </strong>
                  <div className="deliver-options">
                    {transportKm > 0 ? (
                      <>
                        <button
                          className="deliver-btn"
                          disabled={!canPay(agreed, true)}
                          onClick={() => buyWithTransport(agreed)}
                        >
                          <span className="big">🚚</span>
                          <span className="t">Nakliyeyle Gönder</span>
                          <span className="d">
                            +{fmtMoney(transportCost)} · toplam {fmtMoney(agreed + transportCost)}
                            {transportKm > 250 ? " · yarın gelir" : " · bugün gelir"}
                          </span>
                        </button>
                        <button
                          className="deliver-btn primary"
                          disabled={remote || !canPay(agreed, false)}
                          onClick={() => {
                            sfx.travel();
                            setDelivering(agreed);
                          }}
                        >
                          <span className="big">🚗</span>
                          <span className="t">Kendin Sür (3D)</span>
                          <span className="d">
                            Nakliye bedava · {transportKm} km · ~{travelHours(transportKm)} saat · yolda
                            kalma ve kaza riski sende
                          </span>
                        </button>
                      </>
                    ) : (
                      <button
                        className="deliver-btn primary"
                        disabled={!canPay(agreed, false)}
                        onClick={() => buyWithTransport(agreed)}
                      >
                        <span className="big">💰</span>
                        <span className="t">Satın Al</span>
                        <span className="d">Galeri bu ilde — nakliye gerekmez</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
              {slotFull && (
                <div style={{ color: "var(--red)", fontSize: 13, marginTop: 6 }}>
                  ⚠️ Galerinizde boş yer yok! Önce bir araç satın veya Tesis'ten vitrini büyütün.
                </div>
              )}
              {agreed !== null && state.money < agreed && (
                <div style={{ color: "var(--red)", fontSize: 13, marginTop: 6 }}>
                  ⚠️ Kasanızda yeterli para yok ({fmtMoney(agreed)} gerekiyor).
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
