// ankiMerge.test.js — mesclagem de cartões importados (mergeImportedCards)
import { describe, it, expect } from "vitest";
import { mergeImportedCards } from "./anki.js";

let n = 0;
const uid = () => `id${++n}`;
const incoming = (deck, i, extra = {}) => ({ deck, front: `f${i}`, back: `b${i}`, guid: `g${i}`, ...extra });

describe("mergeImportedCards", () => {
  it("junta baralhos pelo nome sem diferenciar maiúsculas", () => {
    const r = mergeImportedCards([], [incoming("Direito", 1), incoming("DIREITO", 2), incoming("Português", 3)], uid);
    expect(r.decks).toHaveLength(2);
    expect(r.added).toBe(3);
    expect(r.decks[0].cards).toHaveLength(2);
  });
  it("ignora cartões repetidos (mesma frente e verso) no mesmo baralho", () => {
    const r = mergeImportedCards([], [incoming("A", 1), incoming("a", 1)], uid);
    expect(r.added).toBe(1);
    expect(r.dup).toBe(1);
  });
  it("atualiza no lugar o cartão que já existe com o mesmo GUID (mantém o id do app)", () => {
    const decks = [{ id: "d1", name: "Direito", cards: [{ id: "c0", front: "f0", back: "b0", guid: "g0", box: 3 }] }];
    const r = mergeImportedCards(decks, [incoming("DIREITO", 0, { anki: { mid: 1 }, html: true })], uid);
    expect(r.updated).toBe(1);
    expect(r.added).toBe(0);
    expect(r.decks[0].cards[0].id).toBe("c0");
    expect(r.decks[0].cards[0].anki).toEqual({ mid: 1 });
  });
  it("importar de novo o mesmo lote não duplica", () => {
    const lote = [incoming("A", 1), incoming("B", 2)];
    const r1 = mergeImportedCards([], lote, uid);
    const r2 = mergeImportedCards(r1.decks, lote, uid);
    expect(r2.decks.reduce((t, d) => t + d.cards.length, 0)).toBe(2);
  });
  it("não é lento com muitos cartões e baralhos", () => {
    const big = [];
    for (let i = 0; i < 20000; i++) big.push(incoming(`B${i % 200}`, i + 100));
    const t = Date.now();
    const r = mergeImportedCards([], big, uid);
    expect(r.added).toBe(20000);
    expect(Date.now() - t).toBeLessThanOrEqual(2000);
  });
});
