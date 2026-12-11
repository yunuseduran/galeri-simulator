import { useState } from "react";
import type { Customer } from "../types";
import { CUSTOMER_STYLE_LABELS, isAvailable } from "../types";
import { fmtMoney, hasCase, senetPlan, SENET_MARKUP, useGame } from "../game/state";
import {
  buyerRespond,
  startBuyerNego,
  type BuyerNegoState,
  type NegoResult,
} from "../game/negotiation";
import { PriceNudges } from "./PriceNudges";
import { ChatBox, Modal, MoneyInput } from "./ui";
import { chance } from "../game/rng";
import { sfx } from "../game/sound";
import { CustomersScene } from "./scenes/TabScenes";
import { ListingDetail } from "./Market";

export function Customers() {
  const { state } = useGame();
  // Müşteri nesnesini sakla: satış sonrası listeden silinse bile modal açık kalsın
  const [nego, setNego] = useState<Customer | null>(null);
  // galeriye gelen satıcının ilanı açıksa sayfanın yerini alır (İlanlar'daki gibi)
  const [walkId, setWalkId] = useState<string | null>(null);
  const walk = walkId ? state.listings.find((l) => l.id === walkId) ?? null : null;
  if (walk)
    return (
      <div className="subview">
        <button className="small back-btn" onClick={() => setWalkId(null)}>
          ← Müşterilere Dön
        </button>
        <ListingDetail listing={walk} onClose={() => setWalkId(null)} />
      </div>
    );

  return (
    <div>
      <div className="card scene-banner" style={{ padding: 8, marginBottom: 12 }}>
        <CustomersScene />
      </div>
      <WalkInSellers onOpen={setWalkId} />
      {state.customers.length === 0 && (
        <div className="empty">
          Şu an galeride müşteri yok. İlanda aracın yoksa müşteri gelmez — Galeri'den 📢 İlana koy.
          Fiyatın makul ve itibarın yüksekse günü bitirince daha çok kişi uğrar.
        </div>
      )}
      <div className="grid">
        {state.customers.map((c) => (
          <CustomerCard key={c.id} customer={c} onNego={() => setNego(c)} />
        ))}
      </div>
      {nego && <NegoModal customer={nego} onClose={() => setNego(null)} />}
    </div>
  );
}

function CustomerCard({ customer, onNego }: { customer: Customer; onNego: () => void }) {
  const { state, dispatch } = useGame();
  const o = state.inventory.find((x) => x.car.id === customer.carId);
  if (!o) return null;
  const inTransit = !isAvailable(o, state.day);
  const inCourt = hasCase(state, { carId: o.car.id });

  return (
    <div className="card">
      <h3>
        {customer.emoji} {customer.name}
      </h3>
      <div className="sub">
        {CUSTOMER_STYLE_LABELS[customer.style]} ·{" "}
        {customer.leavesDay - state.day <= 1 ? "Bugün karar verecek" : "Birkaç gün bekleyebilir"}
      </div>
      <div style={{ fontSize: 13.5, marginBottom: 8 }}>
        İlgilendiği araç:{" "}
        <strong>
          {o.car.year} {o.car.brand} {o.car.model}
        </strong>
        <br />
        Açılış teklifi: <strong style={{ color: "var(--accent2)" }}>{fmtMoney(customer.openingOffer)}</strong>
        <span style={{ color: "var(--muted)" }}> (ilan: {fmtMoney(o.askingPrice)})</span>
      </div>
      <div className="row">
        <button className="primary" onClick={onNego} disabled={!!inTransit || inCourt}>
          💬 Pazarlık Et
        </button>
        <button
          className="small danger"
          onClick={() => dispatch({ type: "CUSTOMER_GONE", customerId: customer.id })}
        >
          Gönder
        </button>
      </div>
      {inCourt && (
        <div style={{ fontSize: 12.5, color: "var(--red)", marginTop: 6 }}>
          ⚖️ Bu aracın davası sürüyor — dosya kapanmadan satılamaz.
        </div>
      )}
      {inTransit && (
        <div style={{ fontSize: 12.5, color: "var(--accent2)", marginTop: 6 }}>
          🚚 Araç henüz nakliyede — yarın gelince satabilirsiniz.
        </div>
      )}
    </div>
  );
}

type Bubble = { who: "me" | "them"; text: string };

function NegoModal({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const { state, dispatch } = useGame();
  // Satış sonrası araç envanterden silinse de modal açık kalsın diye ilk hali saklanır
  const [snapshot] = useState(() =>
    state.inventory.find((x) => x.car.id === customer.carId) ?? null
  );
  const o = state.inventory.find((x) => x.car.id === customer.carId) ?? snapshot;

  const [nego, setNego] = useState<BuyerNegoState>(() => startBuyerNego(customer));
  const [chat, setChat] = useState<Bubble[]>(() => {
    const msgs: Bubble[] = [
      {
        who: "them",
        text: `Merhaba! ${o ? `${o.car.year} ${o.car.brand} ${o.car.model}` : "Araç"} ilgimi çekti. ${
          customer.style === "siki"
            ? "Ama açık konuşayım, piyasayı iyi bilirim."
            : customer.style === "acele"
              ? "Bugün araç alıp çıkmak istiyorum."
              : customer.style === "titiz"
                ? "Aracın geçmişini didik didik incelerim, haberiniz olsun."
                : "Fiyatta anlaşırsak alıcıyım."
        } Teklifim: ${fmtMoney(customer.openingOffer)}`,
      },
    ];
    return msgs;
  });
  const [price, setPrice] = useState(o?.askingPrice ?? 0);
  const [done, setDone] = useState<null | "sold" | "left" | "angry">(null);
  /** Fiyatta anlaşıldı; ödeme şekli (peşin/senet) seçilecek */
  const [agreed, setAgreed] = useState<number | null>(null);

  if (!o) return null;
  const car = o.car;

  // Titiz müşteri gizli arızayı yakalayabilir
  function checkTitiz(): boolean {
    if (customer.style !== "titiz" || car.hiddenFaults.length === 0) return false;
    if (chance(0.7)) {
      setChat((c) => [
        ...c,
        {
          who: "them",
          text: `Bir dakika... Kendi ustama baktırdım, bu araçta "${car.hiddenFaults[0].label}" sorunu var! Bunu söylemediniz. Ben böyle yere güvenmem, iyi günler!`,
        },
      ]);
      sfx.error();
      setDone("angry");
      return true;
    }
    return false;
  }

  function counter() {
    if (done) return;
    sfx.click();
    const p = Math.max(0, Math.round(price));
    if (p <= 0) return;
    setChat((c) => [...c, { who: "me", text: `${fmtMoney(p)} olursa anlaşırız.` }]);
    if (checkTitiz()) return;
    const { result, state: ns } = buyerRespond(customer, nego, p);
    setNego(ns);
    handle(result, p);
  }

  function handle(r: NegoResult, asked: number) {
    if (r.type === "accept") {
      sfx.cash();
      setChat((c) => [...c, { who: "them", text: `${r.message} (${fmtMoney(r.price)})` }]);
      agree(r.price);
    } else if (r.type === "counter") {
      setChat((c) => [...c, { who: "them", text: `${r.message} ${fmtMoney(r.price)}` }]);
      setPrice(Math.round(((asked + r.price) / 2 / 1000)) * 1000);
    } else if (r.type === "reject") {
      setChat((c) => [...c, { who: "them", text: r.message }]);
    } else {
      sfx.error();
      setChat((c) => [...c, { who: "them", text: r.message }]);
      setDone("left");
      dispatch({ type: "CUSTOMER_GONE", customerId: customer.id });
    }
  }

  function acceptOffer() {
    if (done) return;
    if (checkTitiz()) return;
    sfx.cash();
    setChat((c) => [...c, { who: "me", text: `Tamam, ${fmtMoney(nego.lastOffer)} olsun, hayırlı olsun!` }]);
    agree(nego.lastOffer);
  }

  /** Anlaşma ilan fiyatını aşamaz: müşteri ilanda yazanı hatırlatır */
  function agree(x: number) {
    const ask = o?.askingPrice ?? x;
    if (ask > 0 && x > ask) {
      setChat((c) => [...c, { who: "them", text: `İlanda ${fmtMoney(ask)} yazıyor, ${fmtMoney(ask)} veririm.` }]);
      setAgreed(ask);
    } else setAgreed(x);
  }

  function finalize(price: number, senet?: 4 | 8 | 12) {
    sfx.cash();
    setDone("sold");
    dispatch({
      type: "CUSTOMER_DEAL",
      customerId: customer.id,
      price,
      senet: senet ? { count: senet } : undefined,
    });
  }

  return (
    <Modal
      title={`${customer.emoji} ${customer.name} ile pazarlık`}
      onClose={() => {
        if (done === "angry") {
          dispatch({ type: "CUSTOMER_GONE", customerId: customer.id, angry: true });
        }
        onClose();
      }}
    >
      <div className="sub" style={{ color: "var(--muted)" }}>
        {CUSTOMER_STYLE_LABELS[customer.style]} · Araç: {car.year} {car.brand} {car.model} · Maliyetiniz:{" "}
        {fmtMoney(o.totalSpent)}
      </div>
      <div className="ask-line">
        📢 İlan fiyatı: <strong>{fmtMoney(o.askingPrice)}</strong>
        <span style={{ color: "var(--muted)", fontSize: 12 }}> · müşteri ilandan fazlasını ödemez</span>
      </div>

      <div className="nego-layout">
      <ChatBox dep={chat.length + (agreed ?? 0)}>
        {chat.map((b, i) => (
          <div key={i} className={`bubble ${b.who}`}>
            {b.text}
          </div>
        ))}
      </ChatBox>

      {!done && agreed !== null && (
        <div className="card" style={{ borderColor: "var(--green)" }}>
          <strong style={{ color: "var(--green)" }}>🤝 {fmtMoney(agreed)} fiyatta anlaştınız! Ödeme nasıl olsun?</strong>
          <BelowAsk value={agreed} ask={o.askingPrice} />
          {o.legal && (
            <div style={{ fontSize: 12.5, color: "var(--red)", marginTop: 6 }}>
              ⚠️ Bu araçta çözülmemiş hukuki sorun var — satarsanız alıcı dava açar!
            </div>
          )}
          <div className="deliver-options">
            <button className="deliver-btn primary" onClick={() => finalize(agreed)}>
              <span className="big">💵</span>
              <span className="t">Peşin</span>
              <span className="d">{fmtMoney(agreed)} hemen kasanıza girer</span>
            </button>
            {([4, 8, 12] as const).map((n) => {
              const p = senetPlan(agreed, n);
              return (
                <button key={n} className="deliver-btn" onClick={() => finalize(agreed, n)}>
                  <span className="big">🧾</span>
                  <span className="t">Senetli — {n} hafta</span>
                  <span className="d">
                    {fmtMoney(p.down)} peşin + {n} × {fmtMoney(p.installment)} · toplam{" "}
                    {fmtMoney(p.down + p.total)} (+%{Math.round(SENET_MARKUP[n] * 100)} vade farkı) · ödemeyen çıkabilir!
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!done && agreed === null && (
        <>
          <div className="row">
            <MoneyInput value={price} onChange={setPrice} style={{ width: 160 }} onEnter={counter} ariaLabel="Satış fiyatı" />
            <button className="primary" onClick={counter} disabled={price <= 0}>
              Fiyat Söyle
            </button>
            <button className="success" onClick={acceptOffer}>
              {fmtMoney(nego.lastOffer)} teklifini kabul et
              {nego.lastOffer < o.askingPrice ? ` (ilandan ${fmtMoney(o.askingPrice - nego.lastOffer)} eksik)` : ""}
            </button>
          </div>
          <AskBar ask={o.askingPrice} price={price} offer={nego.lastOffer} />
          <BelowAsk value={price} ask={o.askingPrice} label="Söyleyeceğin fiyat" />
          <PriceNudges value={price} onChange={setPrice} />
          {car.hiddenFaults.length > 0 && (
            <div style={{ fontSize: 12.5, color: "var(--accent2)", marginTop: 8 }}>
              🤫 Bu araçta sizin de yeni öğrendiğiniz gizli sorun(lar) olabilir... Satarsanız müşteri
              fark edebilir ve itibarınız zedelenir.
            </div>
          )}
        </>
      )}

      </div>

      {done === "sold" && (
        <div className="card" style={{ borderColor: "var(--green)", color: "var(--green)", marginTop: 8 }}>
          🎉 Satış tamamlandı! Hayırlı olsun.
        </div>
      )}
      {done === "left" && (
        <div className="card" style={{ borderColor: "var(--red)", marginTop: 8 }}>
          Müşteri anlaşamadan ayrıldı.
        </div>
      )}
      {done === "angry" && (
        <div className="card" style={{ borderColor: "var(--red)", color: "var(--red)", marginTop: 8 }}>
          😠 Müşteri gizli arızayı fark etti ve öfkeyle ayrıldı!
        </div>
      )}

      <div className="close-row">
        <button
          onClick={() => {
            if (done === "angry") {
              dispatch({ type: "CUSTOMER_GONE", customerId: customer.id, angry: true });
            }
            onClose();
          }}
        >
          Kapat
        </button>
      </div>
    </Modal>
  );
}

/** İlan fiyatının altına inildiğinde uyarı */
function BelowAsk({ value, ask, label }: { value: number; ask: number; label?: string }) {
  if (ask <= 0 || value <= 0 || value >= ask) return null;
  const pct = ((ask - value) / ask) * 100;
  return (
    <div className="below-ask">
      ⚠️ {label ? `${label} ` : ""}ilan fiyatının %{pct.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} altında ({fmtMoney(ask - value)} eksik)
    </div>
  );
}

/** Pazarlık çubuğu: ilan fiyatı işareti, müşterinin teklifi ve söyleyeceğin fiyat */
function AskBar({ ask, price, offer }: { ask: number; price: number; offer: number }) {
  if (ask <= 0) return null;
  const lo = Math.min(offer, price, ask) * 0.95;
  const hi = Math.max(offer, price, ask) * 1.05;
  const pos = (v: number) => `${(((v - lo) / Math.max(1, hi - lo)) * 100).toFixed(1)}%`;
  return (
    <div className="ask-bar" aria-hidden="true">
      <div className="ask-track" />
      <div className="ask-mark ask" style={{ left: pos(ask) }} title="İlan fiyatı">
        <span>İlan</span>
      </div>
      <div className="ask-mark offer" style={{ left: pos(offer) }} title="Müşterinin teklifi">
        <span>Teklif</span>
      </div>
      <div className="ask-mark you" style={{ left: pos(price) }} title="Senin fiyatın">
        {Math.abs(price - ask) / ask > 0.04 && <span>Sen</span>}
      </div>
    </div>
  );
}

/** Aracını satmak için galeriye gelenler */
function WalkInSellers({ onOpen }: { onOpen: (id: string) => void }) {
  const { state } = useGame();
  const sellers = state.listings.filter((l) => l.walkIn && !l.negotiationDead);
  if (sellers.length === 0) return null;
  const atHome = state.currentCity === state.homeCity;
  const full = state.inventory.length >= state.gallerySlots;
  return (
    <>
      <div className="section-title">🚗 Aracını satmaya gelenler</div>
      <div className="grid" style={{ marginBottom: 14 }}>
        {sellers.map((l) => (
          <div className="card" key={l.id}>
            <h3 style={{ margin: 0 }}>
              {l.car.year} {l.car.brand} {l.car.model}
            </h3>
            <div className="sub">
              {l.sellerName} · {l.sellerMood === "acil" ? "acelesi var" : "aceleci değil"} ·{" "}
              {l.expiresDay - state.day <= 1 ? "bugün karar verecek" : "yarına kadar bekler"}
            </div>
            <div style={{ fontSize: 13.5, marginBottom: 8 }}>
              İstediği: <strong style={{ color: "var(--accent2)" }}>{fmtMoney(l.askingPrice)}</strong> ·{" "}
              {Math.round(l.car.km / 1000)}k km
            </div>
            <button className="primary" disabled={!atHome || full} onClick={() => onOpen(l.id)}>
              🔍 İncele / Pazarlık
            </button>
            {!atHome && <div className="walkin-note">Galerine dönünce görüşebilirsin.</div>}
            {atHome && full && <div className="walkin-note">Galeride yer yok — önce bir araç sat.</div>}
          </div>
        ))}
      </div>
    </>
  );
}
