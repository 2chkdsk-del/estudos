// ankiSched.test.js — agendador com o estado real do Anki (regras do agendador v2 / SM-2)
import { describe, it, expect } from "vitest";
import {
  answerAnki, previewAnki, isAnkiDue, isAnkiLearning, ankiToday, confFromDconf, ankiStatusLabel, deriveFromAnki,
} from "./ankiSched.js";

const CRT = 1646290800; // 2022-03-03 07:00 UTC
const NOW = new Date("2026-12-05T18:00:00Z");
const TODAY = ankiToday(CRT, NOW);
const CONF = confFromDconf({
  new: { delays: [1, 10], initialFactor: 2500, ints: [1, 4, 0] },
  lapse: { delays: [10], leechFails: 8, leechAction: 1, minInt: 1, mult: 0 },
  rev: { ease4: 1.3, ivlFct: 1, maxIvl: 60, hardFactor: 1.2 },
});
const review = (over = {}) => ({
  crt: CRT, type: 2, queue: 2, due: TODAY, ivl: 19, factor: 2500, reps: 10, lapses: 1, left: 0, odue: 0, odid: 0,
  data: '{"lrt":1}', rl: [], c: CONF, tags: "", ...over,
});
const fresh = () => ({ crt: CRT, type: 0, queue: 0, due: 5, ivl: 0, factor: 0, reps: 0, lapses: 0, left: 0, odue: 0, odid: 0, data: "", rl: [], c: CONF, tags: "" });
const ans = (a, r, over = {}) => answerAnki(a, r, { now: NOW, fuzz: false, ...over });

describe("opções do baralho", () => {
  it("lê o intervalo máximo e os passos do arquivo", () => {
    expect(CONF.maxIvl).toBe(60);
    expect(CONF.nd).toEqual([1, 10]);
    expect(CONF.gi).toEqual([1, 4]);
  });
});

describe("cartão em revisão", () => {
  it("Bom multiplica o intervalo pelo fator", () => {
    const { anki } = ans(review(), 3);
    expect(anki.ivl).toBe(47);
    expect(anki.factor).toBe(2500);
    expect(anki.due).toBe(TODAY + 47);
    expect(anki.reps).toBe(11);
  });
  it("Difícil usa 1,2x e reduz o fator em 150", () => {
    const { anki } = ans(review(), 2);
    expect(anki.ivl).toBe(22);
    expect(anki.factor).toBe(2350);
  });
  it("respeita o intervalo máximo (60 dias)", () => {
    expect(ans(review(), 4).anki.ivl).toBe(60);
    expect(ans(review({ ivl: 60, factor: 1300 }), 3).anki.ivl).toBe(60);
  });
  it("cartão atrasado ganha parte do atraso no Bom", () => {
    expect(ans(review({ due: TODAY - 10, c: { ...CONF, maxIvl: 36500 } }), 3).anki.ivl).toBe(Math.trunc((19 + 5) * 2.5));
  });
  it("Errei vira lapso: reaprendendo, fator -200, 1 dia, histórico", () => {
    const { anki, log } = ans(review(), 1);
    expect(anki.type).toBe(3);
    expect(anki.queue).toBe(1);
    expect(anki.lapses).toBe(2);
    expect(anki.factor).toBe(2300);
    expect(anki.ivl).toBe(1);
    expect(log[1]).toBe(1); // ease
    expect(log[2]).toBe(-600); // 10 min de reaprendizado
    expect(log[3]).toBe(19); // intervalo anterior
    expect(log[6]).toBe(1); // tipo: revisão
  });
  it("reaprendendo + Bom volta para revisão", () => {
    const lapsed = ans(review(), 1).anki;
    const back = answerAnki(lapsed, 3, { now: new Date(NOW.getTime() + 11 * 60000), fuzz: false }).anki;
    expect(back.type).toBe(2);
    expect(back.queue).toBe(2);
    expect(back.ivl).toBe(1);
  });
  it("fator nunca fica abaixo de 1300", () => {
    expect(ans(review({ factor: 1300 }), 2).anki.factor).toBe(1300);
    expect(ans(review({ factor: 1300 }), 1).anki.factor).toBe(1300);
  });
  it("8º lapso etiqueta a nota como leech", () => {
    expect(ans(review({ lapses: 7 }), 1).anki.tags).toMatch(/leech/);
  });
  it("fuzz mantém o intervalo perto do ideal", () => {
    for (let i = 0; i < 100; i++) {
      const v = answerAnki(review({ c: { ...CONF, maxIvl: 36500 } }), 3, { now: NOW }).anki.ivl;
      expect(v).toBeGreaterThanOrEqual(43);
      expect(v).toBeLessThanOrEqual(51);
    }
  });
});

describe("cartão novo", () => {
  it("Bom, Bom gradua com 1 dia e fator inicial", () => {
    const a = ans(fresh(), 3).anki;
    expect(a.type).toBe(1);
    const g = answerAnki(a, 3, { now: new Date(NOW.getTime() + 11 * 60000), fuzz: false }).anki;
    expect(g.type).toBe(2);
    expect(g.ivl).toBe(1);
    expect(g.factor).toBe(2500);
  });
  it("Fácil gradua direto com 4 dias", () => {
    expect(ans(fresh(), 4).anki.ivl).toBe(4);
  });
  it("prévia dos botões", () => {
    expect(previewAnki(fresh(), NOW)).toEqual({ again: "1 min", hard: "6 min", good: "10 min", easy: "4 dias" });
  });
});

describe("consultas", () => {
  it("vencimento", () => {
    expect(isAnkiDue(review(), NOW)).toBe(true);
    expect(isAnkiDue(review({ due: TODAY + 1 }), NOW)).toBe(false);
    expect(isAnkiDue(fresh(), NOW)).toBe(true);
    expect(isAnkiDue(review({ queue: -1 }), NOW)).toBe(false);
  });
  it("aprendendo no dia volta para a fila; revisão não", () => {
    expect(isAnkiLearning(ans(fresh(), 3).anki)).toBe(true);
    expect(isAnkiLearning(ans(review(), 3).anki)).toBe(false);
  });
  it("rótulo e campos derivados", () => {
    expect(ankiStatusLabel(review())).toBe("19 dias");
    expect(deriveFromAnki(review(), NOW).box).toBe(4);
  });
  it("não altera o estado original", () => {
    const a = review();
    ans(a, 1);
    expect(a.lapses).toBe(1);
    expect(a.rl).toEqual([]);
  });
  it("marca como alterado e acrescenta uma linha ao histórico", () => {
    const { anki } = ans(review({ rl: [[1, 3, 10, 5, 2500, 1000, 1]] }), 3, { timeMs: 4200 });
    expect(anki.dirty).toBe(true);
    expect(anki.rl).toHaveLength(2);
    expect(anki.rl[1][5]).toBe(4200);
  });
});
