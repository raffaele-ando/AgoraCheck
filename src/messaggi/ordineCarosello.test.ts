import test from "node:test";
import assert from "node:assert/strict";
import { confrontaSlide, ricomponi } from "./ordineCarosello";

const m = (id: string, s: number, x: object = {}) => ({ id, createdAt: { seconds: s }, ...x });
const ids = (l: { id: string }[]) => l.map((x) => x.id).join("");

test("senza ordine scelto: copertina, poi dal piu' recente", () => {
  assert.equal(ids([m("a", 1), m("b", 3), m("c", 2, { isFirstSlideOfCarousel: true })].sort(confrontaSlide)), "cba");
});
test("l'ordine scelto vince sulla data, i nuovi vanno in fondo", () => {
  const l = [
    m("n", 99),
    m("a", 1, { carouselOrder: 0 }),
    m("b", 2, { carouselOrder: 2 }),
    m("c", 3, { carouselOrder: 1 }),
  ];
  assert.equal(ids(l.sort(confrontaSlide)), "acbn");
});
test("la copertina messa dalla Classica resta prima", () => {
  assert.equal(
    ids(
      [m("a", 1, { carouselOrder: 0 }), m("b", 2, { carouselOrder: 1, isFirstSlideOfCarousel: true })].sort(
        confrontaSlide,
      ),
    ),
    "ba",
  );
});
test("con un filtro si muovono solo i visibili", () => {
  assert.deepEqual(ricomponi(["a", "b", "c", "d"], ["d", "b"]), ["a", "d", "c", "b"]);
});
