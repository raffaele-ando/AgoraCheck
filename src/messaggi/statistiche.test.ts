import test from "node:test";
import assert from "node:assert/strict";
import { calcola, finestra } from "./statistiche";

const adesso = new Date(2026, 9, 28, 15, 0).getTime(); // mercoledì, tre giorni dopo il cambio d'ora
const g = (giorniFa: number, ora = 12) => ({ toDate: () => new Date(2026, 9, 28 - giorniFa, ora) });
const m = (giorniFa: number, x: any = {}) => ({
  id: `${giorniFa}-${Math.random()}`,
  createdAt: g(giorniFa, x.ora ?? 12),
  when: "ieri",
  area: "POLIMI",
  ...x,
});

test("il periodo comprende oggi, e il confronto e' lungo uguale", () => {
  const f = finestra(7, adesso, 0);
  assert.equal(new Date(f.da).getDate(), 22);
  assert.equal(new Date(f.da).getHours(), 0);
  assert.equal(new Date(f.prima!.da).getDate(), 15);
});

test("ogni messaggio sta in una colonna sola, anche col cambio d'ora", () => {
  const msgs = Array.from({ length: 30 }, (_, i) => m(i, { ora: i ? 23 : 1 }));
  for (const p of [7, 30, 90, "sempre"] as const) {
    const c = calcola(msgs, [], p, adesso, (x) => x.id);
    assert.equal(
      c.colonne.reduce((s, k) => s + k.n, 0),
      c.ricevuti,
      String(p),
    );
    assert.equal(
      c.griglia.flat().reduce((a, b) => a + b, 0),
      c.ricevuti,
    );
  }
  assert.equal(calcola(msgs, [], 7, adesso, (x) => x.id).colonne.length, 7);
  assert.equal(calcola(msgs, [], 30, adesso, (x) => x.id).ricevuti, 30);
});

test("il confronto c'e' solo se i dati arrivano fin li'", () => {
  assert.equal(calcola([m(1), m(8)], [], 7, adesso, () => "a").prima, null);
  assert.equal(calcola([m(1), m(8), m(20)], [], 7, adesso, () => "a").prima, 1);
});

test("cosa ne facciamo", () => {
  const c = calcola(
    [
      m(1),
      m(1, { isValidatedForCarousel: true }),
      m(2, { publishedAt: g(1), isArchived: true, resolution: "Trovati" }),
      m(2, { publishedAt: g(1), isArchived: true }),
    ],
    [],
    7,
    adesso,
    () => "a",
  );
  assert.deepEqual([c.ricevuti, c.scelti, c.pubblicati, c.conEsito, c.persone], [4, 3, 2, 1, 1]);
});

test("dove si fermano", () => {
  const c = calcola(
    [],
    [
      { createdAt: g(1), hasSubmitted: false, exitField: "none" },
      { createdAt: g(1), hasSubmitted: false, exitField: "fieldTimeWhere", fieldTimeWhen: 4 },
      { createdAt: g(1), hasSubmitted: true, fieldTimeWhen: 8 },
      { createdAt: g(40), hasSubmitted: true },
    ],
    7,
    adesso,
    () => "a",
  );
  assert.deepEqual([c.visite, c.iniziate, c.mandate], [3, 2, 1]);
  assert.deepEqual(c.campi.slice(0, 2), [
    { nome: "Quando", fermi: 0, secondi: 6 },
    { nome: "Dove", fermi: 1, secondi: null },
  ]);
});

test("niente dati, niente numeri inventati", () => {
  const c = calcola([], [], "sempre", adesso, () => "a");
  assert.equal(c.ricevuti, 0);
  assert.equal(c.picco, null);
  assert.equal(c.primaVisita, null);
});
