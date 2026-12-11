import { useState } from "react";
import type { FinanceCat, TaxiKind } from "../types";
import { fmtMoney, useGame } from "../game/state";
import { portfolioValue } from "../game/exchange";
import {
  cardBlock,
  cardDebt,
  cardLimit,
  cardRoom,
  DEPOSIT_COUNT,
  DEPOSIT_MIN,
  DEPOSIT_TERMS,
  DEPOSIT_TOTAL,
  depositTotal,
  FINANCE_LABELS,
  financeNet,
  hasAccountant,
  MONTH_DAYS,
  monthDay,
  monthOf,
  statementLeft,
  taxEstimate,
  TAXI_DEFS,
  TAXI_MAX,
  taxiRent,
  taxiSalePrice,
} from "../game/finance";
import { estateValue } from "../game/estate";
import { sfx } from "../game/sound";
import { MoneyInput } from "./ui";

const daysText = (n: number) => (n < 0 ? `${-n} gün geçti` : n === 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün kaldı`);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmtMoney(Math.abs(n))}`;
const pct = (r: number) => `%${(r * 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;

/** Ticari kart: başvuru, limit, ekstre ve ödeme */
export function BusinessCardBox() {
  const { state, dispatch } = useGame();
  const c = state.card;
  const debt = cardDebt(state);
  const left = statementLeft(state);
  const block = cardBlock(state);
  const [amount, setAmount] = useState(0);
  if (!c)
    return (
      <div className="card fin-card">
        <strong>💳 Ticari kart</strong>
        <p className="hint">
          Tamir, ekspertiz, yol ve ilan gibi küçük masrafları ay sonuna bırakır. Borcunu süresinde tam ödersen harcadığının %1'i
          geri gelir.
        </p>
        <button className="primary" disabled={!!block} onClick={() => dispatch({ type: "CARD_APPLY" })}>
          Başvur (limit {fmtMoney(cardLimit(state))})
        </button>
        {block && <div className="hint">{block}</div>}
      </div>
    );
  const due = left > 0 ? left : debt;
  const pay = (n: number) => {
    sfx.cash();
    dispatch({ type: "CARD_PAY", amount: n });
    setAmount(0);
  };
  return (
    <div className="card fin-card">
      <div className="row between">
        <strong>💳 Ticari kart</strong>
        {c.locked ? (
          <span className="tag red">Kilitli: borcu kapat</span>
        ) : (
          <button className={c.on ? "success" : ""} aria-pressed={c.on} onClick={() => dispatch({ type: "CARD_TOGGLE" })}>
            {c.on ? "Küçük masraflar kartla" : "Küçük masraflar nakit"}
          </button>
        )}
      </div>
      <div className="fin-bar" aria-hidden>
        <span style={{ width: `${Math.min(100, (debt / Math.max(1, c.limit)) * 100)}%` }} />
      </div>
      <div className="row between hint">
        <span>Borç {fmtMoney(debt)}</span>
        <span>Kalan limit {fmtMoney(c.on ? cardRoom(state) : Math.max(0, c.limit - debt))}</span>
      </div>
      {c.statement ? (
        <div>
          Ekstre <strong>{fmtMoney(left)}</strong> · son ödeme {daysText(c.statement.dueDay - state.day)}
        </div>
      ) : (
        <div className="hint">Ekstre her ay başında kesilir, son ödeme ayın 7'si.</div>
      )}
      {debt > 0 && (
        <div className="row">
          <button className="primary" disabled={state.money < due} onClick={() => pay(due)}>
            {left > 0 ? "Ekstreyi öde" : "Borcu öde"} ({fmtMoney(due)})
          </button>
          <MoneyInput value={amount} onChange={setAmount} max={debt} style={{ width: 130 }} ariaLabel="Ödenecek tutar" />
          <button disabled={amount <= 0 || state.money < amount} onClick={() => pay(amount)}>
            Bu kadarını öde
          </button>
        </div>
      )}
    </div>
  );
}

/** Bu ay ve geçen ayın gelir-gideri */
export function CashFlow() {
  const { state } = useGame();
  const f = state.finance;
  const rows = (Object.keys(FINANCE_LABELS) as FinanceCat[]).filter((k) => f.cur[k] || f.prev[k]);
  const cell = (n: number | undefined) => (
    <td style={{ color: (n ?? 0) > 0 ? "var(--green)" : (n ?? 0) < 0 ? "var(--red)" : "var(--muted)" }}>{n ? signed(Math.round(n)) : "—"}</td>
  );
  return (
    <div className="card fin-card">
      <strong>📊 Gelir ve gider</strong>
      {rows.length === 0 ? (
        <div className="hint">Para hareketin oldukça burada görünür.</div>
      ) : (
        <table className="fin-table">
          <thead>
            <tr>
              <th scope="col"></th>
              <th scope="col">Bu ay</th>
              <th scope="col">Geçen ay</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((k) => (
              <tr key={k}>
                <th scope="row">{FINANCE_LABELS[k]}</th>
                {cell(f.cur[k])}
                {cell(f.prev[k])}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Kasadaki değişim</th>
              {cell(financeNet(f.cur))}
              {cell(financeNet(f.prev))}
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  );
}

/** Vergi ve 28 günlük ödeme takvimi */
export function TaxTab() {
  const { state, dispatch } = useGame();
  const d = state.tax.due;
  const start = monthOf(state.day) * MONTH_DAYS + 1;
  const marks = Array.from({ length: MONTH_DAYS }, (_, i) => {
    const day = start + i;
    const m: { icon: string; text: string }[] = [];
    if (day % 7 === 1) m.push({ icon: "🏠", text: "kira ve maaş" });
    if (state.card?.statement?.dueDay === day) m.push({ icon: "💳", text: "kart son ödeme" });
    if (d?.dueDay === day) m.push({ icon: "🧾", text: "verginin son günü" });
    const inc = state.notes.filter((n) => (n.status === "aktif" || n.status === "gecikmis") && n.nextDueDay === day).length;
    if (inc) m.push({ icon: "📩", text: `${inc} senet taksidi gelecek` });
    if (state.deposits.some((x) => x.endDay === day)) m.push({ icon: "🏦", text: "mevduat vadesi" });
    return { day, m };
  });
  const upcoming = marks.filter((x) => x.day >= state.day && x.m.length).slice(0, 6);

  return (
    <>
      <div className="fin-cols">
        <div className="card fin-card">
          <strong>🧾 Vergi</strong>
          {d ? (
            <>
              <div className="fin-big">{fmtMoney(d.amount)}</div>
              <div style={{ color: d.dueDay - state.day <= 2 ? "var(--red)" : undefined }}>Son gün: {daysText(d.dueDay - state.day)}</div>
              <button
                className="primary"
                disabled={state.money < d.amount}
                onClick={() => {
                  sfx.cash();
                  dispatch({ type: "TAX_PAY" });
                }}
              >
                {state.money < d.amount ? "Kasada para yetmiyor" : "Vergiyi öde"}
              </button>
              <div className="hint">Gecikirse günde %1 zam işler, 7 gün sonra kasandan çekilir.</div>
            </>
          ) : (
            <div className="hint">Ödenecek vergin yok.</div>
          )}
        </div>
        <div className="card fin-card">
          <strong>📅 Bu ay</strong>
          <div className="row between">
            <span>Araç kârı</span>
            <strong>{fmtMoney(Math.round(state.tax.monthProfit))}</strong>
          </div>
          <div className="row between">
            <span>Ay sonunda beklenen vergi</span>
            <strong>{fmtMoney(taxEstimate(state))}</strong>
          </div>
          <div className="hint">
            {hasAccountant(state)
              ? "🧮 Muhasebecin vergiyi %30 azaltıyor ve son gün ödüyor."
              : "Vergi, o ayki araç kârının %8'i. Muhasebeci tutarsan %30 azalır."}
          </div>
        </div>
      </div>
      <div className="card fin-card">
        <div className="row between">
          <strong>Ayın {monthDay(state.day)}. günü</strong>
          <span className="hint">1 ay 28 gün</span>
        </div>
        <div className="month-strip">
          {marks.map(({ day, m }) => (
            <div
              key={day}
              className={day === state.day ? "today" : day < state.day ? "past" : ""}
              title={m.map((x) => x.text).join(", ") || undefined}
            >
              <small>{monthDay(day)}</small>
              <span>{m.map((x) => x.icon).join("")}</span>
            </div>
          ))}
        </div>
        <ul className="month-list">
          {upcoming.map(({ day, m }) => (
            <li key={day}>
              <strong>{daysText(day - state.day)}</strong> {m.map((x) => `${x.icon} ${x.text}`).join(", ")}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** Bütün yatırımların özeti */
export function InvestSummary() {
  const { state } = useGame();
  const rows = [
    { key: "Borsa, kripto, döviz ve altın", emoji: "📈", value: Math.round(portfolioValue(state)) },
    { key: "Vadeli mevduat", emoji: "🏦", value: depositTotal(state) },
    { key: "Taksi ve hat plakaları", emoji: "🚕", value: state.taxis.reduce((a, t) => a + t.value, 0) },
    { key: "Emlak ve inşaat", emoji: "🏠", value: estateValue(state) },
  ];
  const total = rows.reduce((a, r) => a + r.value, 0);
  const profit = state.stats.exchangeProfit ?? 0;
  return (
    <div className="card fin-card">
      <div className="fin-cols">
        <div>
          <div className="hint">Yatırımlarının değeri</div>
          <div className="fin-big">{fmtMoney(total)}</div>
        </div>
        <div>
          <div className="hint">Cebe giren yatırım kârı (lige sayılmaz)</div>
          <div className="fin-big" style={{ color: profit >= 0 ? "var(--green)" : "var(--red)" }}>
            {signed(profit)}
          </div>
        </div>
      </div>
      {rows.map((r) => (
        <div key={r.key}>
          <div className="row between">
            <span>
              {r.emoji} {r.key}
            </span>
            <strong>{fmtMoney(r.value)}</strong>
          </div>
          <div className="fin-bar" aria-hidden>
            <span style={{ width: `${total > 0 ? (r.value / total) * 100 : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DepositTab() {
  const { state, dispatch } = useGame();
  const room = Math.min(state.money, DEPOSIT_TOTAL - depositTotal(state));
  const [amount, setAmount] = useState(Math.max(DEPOSIT_MIN, Math.min(500_000, Math.floor(room / 2))));
  const full = state.deposits.length >= DEPOSIT_COUNT;
  const why = full
    ? `En çok ${DEPOSIT_COUNT} mevduat hesabın olabilir.`
    : amount < DEPOSIT_MIN
      ? `En az ${fmtMoney(DEPOSIT_MIN)} yatırabilirsin.`
      : amount > state.money
        ? "Kasada bu kadar para yok."
        : amount > room
          ? `Toplamda en çok ${fmtMoney(DEPOSIT_TOTAL)} yatırılabilir.`
          : null;
  return (
    <>
      <div className="card fin-card">
        <div className="row">
          <strong>🏦 Yatırılacak tutar</strong>
          <MoneyInput value={amount} onChange={setAmount} step={50_000} style={{ width: 170 }} ariaLabel="Mevduat tutarı" />
        </div>
        <div className="fin-cols three">
          {([7, 14, 28] as const).map((d) => (
            <button
              key={d}
              className="fin-pick"
              disabled={!!why}
              onClick={() => {
                sfx.click();
                dispatch({ type: "DEPOSIT_OPEN", amount, days: d });
              }}
            >
              <strong>{d} gün</strong>
              <span>
                {pct(DEPOSIT_TERMS[d])} · +{fmtMoney(Math.round(amount * DEPOSIT_TERMS[d]))}
              </span>
            </button>
          ))}
        </div>
        <div className="hint">{why ?? "Vadesinde faiziyle kendiliğinden döner. Erken bozarsan faiz alamazsın."}</div>
      </div>
      {state.deposits.map((d) => (
        <div className="card fin-card" key={d.id}>
          <div className="row between">
            <span>
              <strong>{fmtMoney(d.amount)}</strong> · vade: {daysText(d.endDay - state.day)} · faiz +{fmtMoney(Math.round(d.amount * d.rate))}
            </span>
            <button
              onClick={() => {
                if (confirm("Mevduatı şimdi bozarsan faiz alamazsın. Bozulsun mu?")) dispatch({ type: "DEPOSIT_BREAK", id: d.id });
              }}
            >
              Erken boz
            </button>
          </div>
        </div>
      ))}
    </>
  );
}

export function TaxiTab() {
  const { state, dispatch } = useGame();
  const full = state.taxis.length >= TAXI_MAX;
  return (
    <>
      <p className="hint">
        Plaka her hafta kira getirir; değeri de haftadan haftaya iner çıkar. Satarken %3 masraf kesilir. En çok {TAXI_MAX} plaka (
        {state.taxis.length}/{TAXI_MAX}).
      </p>
      <div className="fin-cols three">
        {(Object.keys(TAXI_DEFS) as TaxiKind[]).map((k) => {
          const def = TAXI_DEFS[k];
          const price = state.taxiPrices[k];
          return (
            <div className="card fin-card" key={k}>
              <strong>
                {def.emoji} {def.name}
              </strong>
              <div className="hint">Haftada yaklaşık {fmtMoney(taxiRent(k, price))} kira</div>
              <button
                className="primary"
                disabled={full || state.money < price}
                onClick={() => {
                  sfx.buy();
                  dispatch({ type: "TAXI_BUY", kind: k });
                }}
              >
                Al: {fmtMoney(price)}
              </button>
            </div>
          );
        })}
      </div>
      {state.taxis.map((t) => {
        const def = TAXI_DEFS[t.kind];
        const diff = taxiSalePrice(t.value) - t.boughtPrice;
        return (
          <div className="card fin-card" key={t.id}>
            <div className="row between">
              <span>
                <strong>
                  {def.emoji} {def.name}
                </strong>{" "}
                · alış {fmtMoney(t.boughtPrice)} · satarsan{" "}
                <span style={{ color: diff >= 0 ? "var(--green)" : "var(--red)" }}>{signed(diff)}</span>
              </span>
              <button
                onClick={() => {
                  sfx.cash();
                  dispatch({ type: "TAXI_SELL", id: t.id });
                }}
              >
                Sat: {fmtMoney(taxiSalePrice(t.value))}
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}
