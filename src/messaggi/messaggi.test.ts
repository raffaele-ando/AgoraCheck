import test from "node:test";
import assert from "node:assert/strict";
import {
  archivia,
  ateneoDi,
  caroselli,
  comEra,
  posizioni,
  corrisponde,
  luogoDi,
  ordina,
  pubblica,
  rimettiFraINuovi,
  scegli,
  statoDi,
  tipoDi,
  TOGLI,
  type MessaggioFlusso,
  type Ritocco,
} from "./messaggi";

/** Cio' che fa il database quando riceve un ritocco. */
const applica = (m: MessaggioFlusso, r: Ritocco): MessaggioFlusso => {
  const o: any = { ...m };
  for (const [k, v] of Object.entries(r)) v === TOGLI ? delete o[k] : (o[k] = v);
  return o;
};
const nuovo: MessaggioFlusso = { id: "a", lookingFor: "Felpa gialla", when: "lunedì", city: "MILANO", area: "POLIMI" };

test("ogni passaggio porta nello stato che dice, da qualunque stato", () => {
  const passi = [
    ["scelto", scegli("io")],
    ["archiviato", archivia()],
    ["pubblicato", pubblica("io", "carosello")],
    ["nuovo", rimettiFraINuovi()],
  ] as const;
  for (const [, da] of passi)
    for (const [atteso, r] of passi) assert.equal(statoDi(applica(applica(nuovo, da), r)), atteso);
});

test("annulla rimette esattamente com'era", () => {
  const scelto = applica(
    { ...nuovo, carouselOrder: 3, isFirstSlideOfCarousel: true },
    { isValidatedForCarousel: true, isArchived: false },
  );
  assert.deepEqual(applica(applica(scelto, pubblica("io")), comEra(scelto)), scelto);
  assert.equal(statoDi(applica(applica(nuovo, archivia()), comEra(nuovo))), "nuovo");
});

test("si capisce con la dashboard Classica", () => {
  assert.equal(statoDi({ id: "x", isArchived: true, isValidatedForCarousel: true }), "scelto");
  assert.equal(applica(nuovo, pubblica("io")).isArchived, true);
  // Ripristinato di la': torna nuovo anche se la data di uscita e' rimasta.
  assert.equal(statoDi({ ...applica(nuovo, pubblica("io")), isArchived: false }), "nuovo");
});

test("tipo, ateneo e ricerca", () => {
  assert.equal(tipoDi(nuovo), "spotted");
  assert.equal(tipoDi({ id: "x", type: "spotted" }), "ricerca");
  assert.equal(tipoDi({ id: "x", type: "sondaggio" }), "sondaggio");
  assert.equal(ateneoDi({ city: "MILANO" }), "MILANO");
  assert.deepEqual(luogoDi("POLITO"), { city: "TORINO", area: "POLITO" });
  assert.deepEqual(luogoDi("GENOVA"), { city: "GENOVA", area: "GENOVA" });
  assert.ok(corrisponde({ ...nuovo, instagram: "sara.mrt" }, "@Sara"));
  assert.ok(!corrisponde(nuovo, "verde"));
});

test("i pubblicati stanno in ordine di uscita", () => {
  const l = [
    { id: "a", createdAt: { seconds: 9 }, publishedAt: { seconds: 1 } },
    { id: "b", createdAt: { seconds: 1 }, publishedAt: { seconds: 9 } },
  ];
  assert.deepEqual(
    ordina(l, "pubblicato").map((m) => m.id),
    ["b", "a"],
  );
  assert.deepEqual(
    ordina(l, "tutti").map((m) => m.id),
    ["a", "b"],
  );
});

test("un carosello per ateneo, in ordine, senza sondaggi", () => {
  const m = (id: string, area: string, x: Partial<MessaggioFlusso> = {}): MessaggioFlusso => ({
    id,
    area,
    when: "ieri",
    isValidatedForCarousel: true,
    ...x,
  });
  const l = [
    m("a", "POLIMI", { carouselOrder: 1 }),
    m("b", "POLIMI", { carouselOrder: 0, isFirstSlideOfCarousel: true }),
    m("c", "BOCCONI"),
    m("d", "POLIMI", { type: "sondaggio" }),
    { id: "e", area: "POLIMI" },
  ];
  const g = caroselli(l);
  assert.deepEqual(
    g.map((x) => [x.ateneo, x.slide.map((s) => s.id).join("")]),
    [
      ["POLIMI", "ba"],
      ["BOCCONI", "c"],
    ],
  );
  assert.deepEqual(posizioni(g[0].slide, ["a", "b"]), [
    { id: "a", dati: { carouselOrder: 0, isFirstSlideOfCarousel: true } },
    { id: "b", dati: { carouselOrder: 1, isFirstSlideOfCarousel: false } },
  ]);
  assert.equal(posizioni(g[0].slide, ["b", "a"]).length, 0);
});
