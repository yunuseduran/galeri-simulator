/** Sunucudaki servet hesabı (wealth_of). Hiçbir satır okumaz/yazmaz, yalnız işlevi dener. npm run test:wealth-db */
const { createSuite, connect } = require("./db-test-helpers.cjs");

(async () => {
  const t = createSuite();
  const c = await connect();
  const w = async (d) => Number((await c.query("select public.wealth_of($1::jsonb) as w", [JSON.stringify(d)])).rows[0].w);
  try {
    const old = { money: 100, inventory: [{ totalSpent: 50 }], notes: [{ remaining: 20 }], loans: [{ remaining: 30 }], exchange: { holdings: { A: { qty: 2, cost: 5 } }, prices: { A: 10 } } };
    t.assert((await w(old)) === 160, "eski kayıtta sonuç aynı");
    t.assert((await w({ ...old, deposits: [{ amount: 1000 }], taxis: [{ value: 500 }], properties: [{ value: 200 }] })) === 1860, "mevduat, taksi plakası ve mülk sayılır");
    t.assert((await w({ ...old, card: { spent: 10, carry: 5, statement: { amount: 40, paid: 15 } } })) === 120, "kart borcu düşülür");
    t.assert((await w({ ...old, card: { spent: 10, carry: 5, statement: null } })) === 145, "ekstresiz kart");
    t.assert((await w({ ...old, card: null, deposits: null, taxis: {}, properties: "x" })) === 160, "boş ya da bozuk alanlar hata vermez");
  } catch (e) {
    t.fail(e.message);
  } finally {
    await c.end();
  }
  console.log(t.failed ? "\nBAŞARISIZ" : "\nTÜM TESTLER GEÇTİ");
  process.exit(t.failed ? 1 : 0);
})();
