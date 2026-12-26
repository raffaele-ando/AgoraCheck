import test from "node:test";
import assert from "node:assert/strict";
import { coppieDi, esclusiDi, profiloDi, raggruppa, type Messaggio, type Profili } from ".";
import { postDi, uscitiDi } from "../post";

const ora = (n: number) => ({ toDate: () => new Date(n), toMillis: () => n, seconds: n / 1000 });
let i = 0;
const da = (token: string, x: Partial<Messaggio> = {}): Messaggio => ({
  id: `m${++i}`,
  lookingFor: "ciao",
  createdAt: ora(1e12 + i),
  parsedAdvanced: { behavior: { cmk: token } },
  deviceInfo: { userAgent: "Android" },
  ...x,
});

test("lo stesso dispositivo e' una persona, dispositivi diversi no", () => {
  const p = raggruppa([da("aaaaaaaa1"), da("aaaaaaaa1"), da("bbbbbbbb2")], {});
  assert.deepEqual(p.map((x) => x.msgCount).sort(), [1, 2]);
});
test("un nome Instagram usato sempre unisce, uno nominato una volta no", () => {
  const uno = da("cccccccc3", { instagram: "Marco_B" });
  const due = da("dddddddd4", { instagram: "@marco_b" });
  assert.equal(raggruppa([uno, due], {}).length, 1);
  const altri = Array.from({ length: 5 }, (_, k) => da("eeeeeeee5", { instagram: `altro${k}` }));
  assert.equal(raggruppa([uno, da("eeeeeeee5", { instagram: "marco_b" }), ...altri], {}).length, 2);
});
test("unire a mano vale sempre, scollegare anche", () => {
  const [a, b] = [da("ffffffff6"), da("99999999a")];
  const profili: Profili = { [profiloDi(b)]: { linkedToProfileId: profiloDi(a) } };
  assert.equal(raggruppa([a, b], profili).length, 1);
  assert.equal(
    raggruppa([a, b], { [profiloDi(b)]: { linkedToProfileId: profiloDi(a), excludeFromAutoGrouping: true } }).length,
    2,
  );
});
test("stesso hardware: si propone una volta sola, e un no non torna", () => {
  const con = (t: string): Messaggio =>
    da(t, {
      parsedAdvanced: {
        behavior: { cmk: t },
        hardware: { gpu: "Adreno", screen: "412x915", cores: 8 },
        software: { canvasSample: "k1", audioSample: "k2" },
      },
    });
  const [a, b] = [con("a1a1a1a1a1"), con("b2b2b2b2b2")];
  const c = coppieDi(raggruppa([a, a, b], {}));
  assert.equal(c.length, 1);
  assert.equal(c[0]!.a.msgCount, 2);
  assert.equal(
    coppieDi(raggruppa([a, a, b], { [c[0]!.a.profileIds[0]!]: { dismissedMatches: [c[0]!.proposta.dismissKey] } }))
      .length,
    0,
  );
});
test("fuori dalle statistiche un dispositivo, fuori la persona", () => {
  const [a, b] = [da("g1g1g1g1g1", { instagram: "x.y" }), da("h2h2h2h2h2", { instagram: "x.y" })];
  const p = raggruppa([a, b], {});
  assert.equal(esclusiDi(p, { [profiloDi(a)]: { ignoredFromAnalytics: true } }).size, 2);
});

const tenuto = (n: number, x: Partial<Messaggio> = {}): Messaggio => ({
  id: `t${n}`,
  lookingFor: "x",
  when: "ieri",
  area: "POLIMI",
  isValidatedForCarousel: true,
  carouselOrder: n,
  ...x,
});
test("un post passa avanti solo quando e' tutto scaricato, e torna indietro se si aggiunge", () => {
  const s = [0, 1].map((n) => tenuto(n, { downloadedAt: ora(1) }));
  assert.equal(postDi(s)[0]!.tappa, "pronto");
  const [p] = postDi([...s, tenuto(2)]);
  assert.deepEqual([p!.tappa, p!.daScaricare], ["lavoro", 1]);
});
test("oltre venti si aspetta il post dopo", () => {
  const [p] = postDi(Array.from({ length: 23 }, (_, n) => tenuto(n)));
  assert.deepEqual([p!.slide.length, p!.attesa.length], [20, 3]);
});
test("i pubblicati insieme sono un post; due storie restano due", () => {
  const u = (n: number, t: number, come: "carosello" | "storia") =>
    tenuto(n, { isValidatedForCarousel: false, isArchived: true, publishedAt: ora(t), publishedAs: come });
  const r = uscitiDi([u(1, 5e6, "carosello"), u(0, 5e6 + 900, "carosello"), u(2, 9e6, "storia"), u(3, 9e6, "storia")]);
  assert.deepEqual(
    r.map((x) => x.slide.length),
    [1, 1, 2],
  );
  assert.deepEqual(
    r[2]!.slide.map((m) => m.id),
    ["t0", "t1"],
  );
});
