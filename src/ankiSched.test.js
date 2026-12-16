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
  it("Bom multiplica o intervalo pelo fator (arredondado, como o Anki)", () => {
    const { anki } = ans(review(), 3);
    expect(anki.ivl).toBe(48); // 19 x 2,5 = 47,5
    expect(anki.factor).toBe(2500);
    expect(anki.due).toBe(TODAY + 48);
    expect(anki.reps).toBe(11);
  });
  it("Difícil usa 1,2x e reduz o fator em 150", () => {
    const { anki } = ans(review(), 2);
    expect(anki.ivl).toBe(23); // 19 x 1,2 = 22,8
    expect(anki.factor).toBe(2350);
  });
  it("respeita o intervalo máximo (60 dias)", () => {
    expect(ans(review(), 4).anki.ivl).toBe(60);
    expect(ans(review({ ivl: 60, factor: 1300 }), 3).anki.ivl).toBe(60);
  });
  it("cartão atrasado ganha parte do atraso no Bom", () => {
    expect(ans(review({ due: TODAY - 10, c: { ...CONF, maxIvl: 36500 } }), 3).anki.ivl).toBe(60); // (19 + 10/2) x 2,5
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
      expect(v).toBeLessThanOrEqual(52);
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


// Valores conferidos contra o motor real do Anki 26.11 (agendador v3), com as mesmas opções de baralho:
// faixa observada em 1500 sorteios por situação, e comportamento de passos, lapsos e reaprendizado.
describe("fiel ao Anki 26.11 (agendador v3)", () => {
  const BIG = { ...CONF, maxIvl: 36500 };
  const rev = (over) => review({ c: BIG, ...over });
  const faixa = (a, rating) => [
    answerAnki(a, rating, { now: NOW, rnd: () => 0 }).anki.ivl,
    answerAnki(a, rating, { now: NOW, rnd: () => 0.999999 }).anki.ivl,
  ];

  it("faixa de variação do intervalo igual à do Anki", () => {
    expect(faixa(rev({ ivl: 25 }), 3)).toEqual([57, 68]);
    expect(faixa(rev({ ivl: 25, due: TODAY - 3 }), 3)).toEqual([61, 72]); // atraso entra como fração de dia
    expect(faixa(rev({ ivl: 1, due: TODAY - 3 }), 3)).toEqual([5, 8]);
    expect(faixa(rev({ ivl: 10 }), 3)).toEqual([22, 28]);
    expect(faixa(rev({ ivl: 2 }), 3)).toEqual([4, 6]);
    expect(faixa(rev({ ivl: 25 }), 2)).toEqual([27, 33]);
    expect(faixa(rev({ ivl: 5 }), 2)).toEqual([6, 8]); // Difícil nunca fica abaixo do intervalo + 1
    expect(faixa(rev({ ivl: 25 }), 4)).toEqual([75, 87]);
  });

  it("Errei encurta o intervalo pelo multiplicador, com a mesma variação", () => {
    const c = { ...BIG, mult: 0.5 };
    const lapso = answerAnki(rev({ c, ivl: 20 }), 1, { now: NOW, fuzz: false }).anki;
    expect(lapso.type).toBe(3);
    expect(lapso.ivl).toBe(10);
    const [lo, hi] = [answerAnki(rev({ c, ivl: 20 }), 1, { now: NOW, rnd: () => 0 }).anki.ivl, answerAnki(rev({ c, ivl: 20 }), 1, { now: NOW, rnd: () => 0.999999 }).anki.ivl];
    expect([lo, hi]).toEqual([8, 12]);
  });

  it("Errei de novo no reaprendizado reduz o intervalo outra vez (como o Anki)", () => {
    const c = { ...BIG, mult: 0.5 };
    const lapso = answerAnki(rev({ c, ivl: 20 }), 1, { now: NOW, fuzz: false }).anki;
    const outra = answerAnki(lapso, 1, { now: NOW, fuzz: false }).anki;
    expect(outra.ivl).toBe(5);
    expect(outra.type).toBe(3);
  });

  it("reaprendizado: Bom mantém o intervalo e Fácil soma 1 dia", () => {
    const c = { ...BIG, mult: 0.5 };
    const lapso = answerAnki(rev({ c, ivl: 16 }), 1, { now: NOW, fuzz: false }).anki; // ivl 8
    expect(answerAnki(lapso, 3, { now: NOW, fuzz: false }).anki.ivl).toBe(8);
    expect(answerAnki(lapso, 4, { now: NOW, fuzz: false }).anki.ivl).toBe(9);
  });

  it("`left` guarda só os passos restantes e lê o formato antigo (x 1000)", () => {
    const base = { ...fresh(), c: CONF };
    expect(ans(base, 1).anki.left).toBe(2);
    expect(ans(base, 3).anki.left).toBe(1);
    const antigo = { ...base, type: 1, queue: 1, left: 2002, due: NOW.getTime() / 1000 };
    const novo = { ...base, type: 1, queue: 1, left: 2, due: NOW.getTime() / 1000 };
    expect(ans(antigo, 3).anki.left).toBe(ans(novo, 3).anki.left);
  });

  it("passos de aprendizado levam o acréscimo sorteado de até 25% (máx. 5 min)", () => {
    const base = { ...fresh(), c: CONF };
    const t = Math.floor(NOW.getTime() / 1000);
    const lo = answerAnki(base, 3, { now: NOW, rnd: () => 0 }).anki.due - t;
    const hi = answerAnki(base, 3, { now: NOW, rnd: () => 0.999999 }).anki.due - t;
    expect(lo).toBe(600);
    expect(hi).toBe(600 + 149); // 25% de 10 min = 150 s
  });

  it("sem passos de aprendizado, qualquer resposta (menos Fácil) gradua na hora", () => {
    const base = { ...fresh(), c: { ...CONF, nd: [] } };
    for (const r of [1, 2, 3]) {
      const a = ans(base, r).anki;
      expect([a.type, a.queue, a.ivl]).toEqual([2, 2, 1]);
    }
    expect(ans(base, 4).anki.ivl).toBe(4);
  });

  it("sem passos de reaprendizado, o cartão volta para revisão sem reduzir o intervalo", () => {
    const sem = { ...BIG, ld: [], mult: 0.3 };
    const preso = { ...review({ c: sem }), type: 3, queue: 1, ivl: 20, left: 1, due: NOW.getTime() / 1000 };
    for (const r of [1, 2, 3]) {
      const a = ans(preso, r).anki;
      expect([a.type, a.queue, a.ivl]).toEqual([2, 2, 20]);
    }
    expect(ans(preso, 4).anki.ivl).toBe(21);
  });
});

describe("virada do dia (aprendizado)", () => {
  // CRT = 07:00 UTC: a virada do dia do Anki acontece às 07:00 UTC (04:00 em Brasília)
  const umPasso = confFromDconf({ new: { delays: [10], initialFactor: 2500, ints: [1, 4] }, lapse: { delays: [10] }, rev: { maxIvl: 36500 } });
  const novo = () => ({ ...fresh(), c: umPasso });
  const perto = new Date("2026-12-06T06:55:00Z"); // 5 min antes da virada: o passo de 10 min não cabe no dia
  const cedo = new Date("2026-12-06T06:30:00Z"); // 30 min antes: o passo cabe

  it("Errei: passo que não cabe no dia vai para o aprendizado em dias (queue 3) e vence amanhã", () => {
    const { anki } = answerAnki(novo(), 1, { now: perto, fuzz: false });
    expect(anki.type).toBe(1);
    expect(anki.queue).toBe(3);
    expect(anki.due).toBe(ankiToday(CRT, perto) + 1);
  });
  it("Errei: passo que cabe no dia continua no mesmo dia (queue 1)", () => {
    const { anki } = answerAnki(novo(), 1, { now: cedo, fuzz: false });
    expect(anki.queue).toBe(1);
    expect(anki.due).toBeLessThanOrEqual(CRT + (ankiToday(CRT, cedo) + 1) * 86400 - 1);
  });
  it("com um único passo de aprendizado, Bom gradua na hora (inclusive perto da virada)", () => {
    for (const now of [perto, cedo]) {
      const { anki } = answerAnki(novo(), 3, { now, fuzz: false });
      expect(anki.type).toBe(2);
      expect(anki.queue).toBe(2);
      expect(anki.ivl).toBe(1);
    }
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
