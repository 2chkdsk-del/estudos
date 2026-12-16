// ankiSched.js
// Agendador que usa o ESTADO REAL do Anki (cartões importados de um .apkg), em vez de
// converter para caixas ou FSRS. Segue o agendador v3 do Anki (SM-2), conferido contra o motor real do Anki 26.11:
//   - novo -> passos de aprendizado -> graduação (intervalo em dias + fator de facilidade)
//   - revisão: Difícil / Bom / Fácil mudam intervalo e fator; Errei vira lapso (reaprendizado)
//   - respeita as opções do baralho lidas do arquivo (passos, intervalo máximo, bônus do Fácil...)
//
// O estado fica em `card.anki` e usa os mesmos campos da tabela `cards` do Anki
// (type, queue, due, ivl, factor, reps, lapses, left...), para exportar de volta sem perdas:
//   type   0 novo, 1 aprendendo, 2 revisão, 3 reaprendendo
//   queue  0 novo, 1 aprendendo (due = segundos), 2 revisão (due = dia), 3 aprendizado em dias,
//          -1 suspenso, -2/-3 enterrado
//   due    novo: posição · queue 1: timestamp em segundos · queue 2/3: dia (desde crt)
//   ivl    dias · factor: facilidade x 1000 · left: passos restantes (+ 1000 x restantes hoje)
// Campos extras: crt (criação da coleção, s), c (opções do baralho), rl (revlog real, em linhas
// [id, ease, ivl, lastIvl, factor, time, type]), dirty (revisado no app depois da importação).
//
// Este arquivo não depende de nenhuma biblioteca (roda igual no navegador e no Node).

const DAY = 86400;
const DAY_MS = 86400000;

export const ANKI_RATING = { AGAIN: 1, HARD: 2, GOOD: 3, EASY: 4 };

/** Opções padrão do Anki (usadas quando o arquivo não traz as do baralho). */
export const DEFAULT_ANKI_CONF = {
  nd: [1, 10], // passos de aprendizado (min)
  ld: [10], // passos de reaprendizado (min)
  gi: [1, 4], // intervalo ao graduar (Bom) e ao graduar com Fácil (dias)
  f0: 2500, // facilidade inicial
  mult: 0, // novo intervalo após lapso (multiplicador)
  minInt: 1, // intervalo mínimo após lapso
  maxIvl: 36500,
  e4: 1.3, // bônus do Fácil
  ifc: 1, // modificador de intervalo
  hf: 1.2, // intervalo do Difícil
  lf: 8, // limite de lapsos para "sanguessuga"
  la: 1, // ação da sanguessuga (0 suspender, 1 só etiquetar)
};

/** Converte `dconf[id]` do Anki (JSON do esquema 11) para as opções compactas do app. */
export function confFromDconf(d) {
  if (!d || typeof d !== "object") return { ...DEFAULT_ANKI_CONF };
  const n = d.new || {};
  const l = d.lapse || {};
  const r = d.rev || {};
  const num = (v, f) => (typeof v === "number" && Number.isFinite(v) ? v : f);
  const arr = (v, f) => (Array.isArray(v) ? v.map(Number).filter((x) => Number.isFinite(x) && x > 0) : f);
  const ints = Array.isArray(n.ints) ? n.ints.map(Number) : [];
  return {
    nd: arr(n.delays, DEFAULT_ANKI_CONF.nd),
    ld: arr(l.delays, DEFAULT_ANKI_CONF.ld),
    gi: [num(ints[0], 1) || 1, num(ints[1], 4) || 4],
    f0: num(n.initialFactor, 2500),
    mult: num(l.mult, 0),
    minInt: Math.max(1, num(l.minInt, 1)),
    maxIvl: Math.max(1, num(r.maxIvl, 36500)),
    e4: num(r.ease4, 1.3),
    ifc: num(r.ivlFct, 1),
    hf: num(r.hardFactor, 1.2),
    lf: num(l.leechFails, 8),
    la: num(l.leechAction, 1),
  };
}

/* ---------------- tempo ---------------- */

/** Dia atual do Anki: dias desde a criação da coleção (crt já está na hora de virada do dia). */
export function ankiToday(crt, now = new Date()) {
  return Math.floor((now.getTime() / 1000 - crt) / DAY);
}
const dayCutoff = (crt, today) => crt + (today + 1) * DAY;

/** Dia do Anki -> data ISO local (AAAA-MM-DD) de calendário. */
function isoOf(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
export function ankiDueToISO(a, now = new Date()) {
  if (!a) return null;
  if (a.queue === 1) return isoOf(new Date(a.due * 1000));
  if (a.queue === 2 || a.queue === 3) return isoOf(new Date((a.crt + a.due * DAY) * 1000));
  return null;
}

/* ---------------- intervalos de revisão (como o v3 do Anki) ---------------- */
// Faixas da variação aleatória: [de, até, fator]. A variação (delta) cresce com o intervalo.
const FUZZ_RANGES = [[2.5, 7, 0.15], [7, 20, 0.1], [20, Infinity, 0.05]];
function fuzzDelta(iv) {
  if (iv < 2.5) return 0;
  return FUZZ_RANGES.reduce((d, [from, to, f]) => d + f * Math.max(0, Math.min(to, iv) - from), 1);
}
/**
 * Intervalo em dias, limitado a [minimum, maximum]. Sem `fuzz` arredonda; com `fuzz` sorteia entre
 * round(iv - delta) e round(iv + delta) (o v3 limita o intervalo ANTES de calcular a variação).
 */
function reviewInterval(iv, minimum, maximum, fuzz, rnd) {
  const mn = Math.min(Math.max(minimum, 1), maximum);
  const x = Math.min(Math.max(iv, mn), maximum);
  if (!fuzz) return Math.round(x);
  const d = fuzzDelta(x);
  const lo = Math.min(Math.max(Math.round(x - d), mn), maximum);
  const hi = Math.min(Math.max(Math.round(x + d), mn), maximum);
  return lo + Math.floor(rnd() * (hi - lo + 1));
}
// Novo intervalo depois de um lapso (e de "Errei" no reaprendizado, que aplica a redução de novo).
const lapseInterval = (a, c, fuzz, rnd) => reviewInterval(Math.max(a.ivl * c.mult, c.minInt), 1, c.maxIvl, fuzz, rnd);

/* ---------------- passos de aprendizado ---------------- */
// `left` = passos restantes. (Coleções antigas guardam também "passos que cabem hoje" x 1000; só o resto da divisão por 1000 importa.)
const remaining = (left) => left % 1000;
const delayForGrade = (delays, left) => {
  const d = delays[delays.length - remaining(left)];
  return (d !== undefined ? d : delays.length ? delays[0] : 1) * 60;
};
// Difícil no aprendizado: no primeiro passo, média entre o passo atual e o próximo;
// nos demais, repete o passo atual. Com um único passo, 1,5x o passo.
const delayForRepeat = (delays, left) => {
  const d1 = delayForGrade(delays, left);
  const d2 = delays.length > 1 ? delayForGrade(delays, remaining(left) - 1) : d1 * 2;
  return Math.trunc((d1 + Math.max(d1, d2)) / 2);
};

/* ---------------- resposta ---------------- */

function reviewIvl(a, rating, today, fuzz, rnd) {
  const c = a.c;
  const due = a.odid ? a.odue : a.due;
  const late = Math.max(0, today - due);
  const fct = a.factor / 1000;
  const hard = reviewInterval(a.ivl * c.hf * c.ifc, c.hf > 1 ? a.ivl + 1 : 0, c.maxIvl, fuzz, rnd);
  if (rating === 2) return hard;
  const good = reviewInterval((a.ivl + late / 2) * fct * c.ifc, c.hf > 1 ? hard + 1 : a.ivl + 1, c.maxIvl, fuzz, rnd);
  if (rating === 3) return good;
  return reviewInterval((a.ivl + late) * fct * c.e4 * c.ifc, good + 1, c.maxIvl, fuzz, rnd);
}

/**
 * Aplica uma resposta ao estado do Anki. Devolve { anki, log } sem alterar o original.
 * @param {object} a    card.anki
 * @param {number} rating 1 Errei, 2 Difícil, 3 Bom, 4 Fácil
 * @param {{now?: Date, fuzz?: boolean, rnd?: ()=>number, timeMs?: number}} opts
 */
export function answerAnki(a0, rating, opts = {}) {
  if (![1, 2, 3, 4].includes(rating)) throw new RangeError(`Resposta inválida: ${rating}`);
  const now = opts.now || new Date();
  const rnd = opts.rnd || Math.random;
  const fuzz = opts.fuzz !== false;
  const nowSec = Math.floor(now.getTime() / 1000);
  const a = { ...a0 };
  const c = a.c || DEFAULT_ANKI_CONF;
  a.c = c;
  const today = ankiToday(a.crt, now);
  const cutoff = dayCutoff(a.crt, today);
  a.reps += 1;
  let logType;
  let logIvl;
  let logLast;

  // Passo que ainda cabe no dia: fila de aprendizado (due = horário, com um pequeno acréscimo sorteado de
  // até 25% ou 5 min, como o Anki faz). Passa da virada do dia: aprendizado em dias.
  const reschedLrn = (delaySec) => {
    a.due = nowSec + delaySec;
    if (a.due < cutoff) {
      const extra = fuzz ? Math.min(300, Math.trunc(delaySec * 0.25)) : 0;
      a.due = Math.min(cutoff - 1, a.due + Math.floor(rnd() * Math.max(extra, 1)));
      a.queue = 1;
    } else {
      a.due = today + Math.trunc((a.due - cutoff) / DAY) + 1;
      a.queue = 3;
    }
  };

  if (a.queue === 0 || a.type === 0) {
    // cartão novo: entra em aprendizado
    a.type = 1;
    a.queue = 1;
    a.left = c.nd.length;
  }

  if (a.queue === 1 || a.queue === 3) {
    const relearn = a.type === 3;
    const delays = relearn ? c.ld : c.nd;
    logType = relearn ? 2 : 0;
    const lastLeft = a.left;
    let leaving = false;
    // Sem passos configurados (ex.: o baralho foi editado): o Anki gradua na hora, sem repetir passo nem reduzir o intervalo
    const eff = !delays.length && (rating === 1 || rating === 2) ? 3 : rating;
    if (eff === 4) {
      // graduar na hora
      if (relearn) { a.ivl += 1; a.due = today + a.ivl; a.type = 2; a.queue = 2; }
      else { a.ivl = reviewInterval(c.gi[1], 1, c.maxIvl, fuzz, rnd); a.due = today + a.ivl; a.factor = c.f0; a.type = 2; a.queue = 2; }
      leaving = true;
    } else if (eff === 3) {
      if (remaining(a.left) - 1 <= 0) {
        if (relearn) { a.due = today + a.ivl; a.type = 2; a.queue = 2; }
        else { a.ivl = reviewInterval(c.gi[0], 1, c.maxIvl, fuzz, rnd); a.due = today + a.ivl; a.factor = c.f0; a.type = 2; a.queue = 2; }
        leaving = true;
      } else {
        a.left = remaining(a.left) - 1;
        reschedLrn(delayForGrade(delays, a.left));
      }
    } else if (eff === 2) {
      reschedLrn(delayForRepeat(delays, a.left));
    } else {
      a.left = delays.length;
      if (a.type === 3) a.ivl = lapseInterval(a, c, fuzz, rnd); // reaprendendo: o Anki aplica a redução do lapso de novo
      reschedLrn(delayForGrade(delays, a.left));
    }
    if (leaving) { a.odue = 0; a.odid = 0; a.left = 0; }
    logLast = -delayForGrade(delays, lastLeft);
    logIvl = leaving ? a.ivl : -delayForGrade(delays, a.left);
  } else {
    // cartão em revisão
    logType = 1;
    logLast = a.ivl;
    if (rating === 1) {
      a.lapses += 1;
      a.ivl = lapseInterval(a, c, fuzz, rnd);
      a.factor = Math.max(1300, a.factor - 200);
      a.due = today + a.ivl;
      let leechSuspended = false;
      if (c.lf && a.lapses >= c.lf && (a.lapses - c.lf) % Math.max(Math.trunc(c.lf / 2), 1) === 0) {
        if (!/(^|\s)leech(\s|$)/i.test(a.tags || "")) a.tags = ` ${(a.tags || "").trim()} leech `.replace(/\s+/g, " ");
        if (c.la === 0) { a.queue = -1; leechSuspended = true; }
      }
      logIvl = 0;
      if (!leechSuspended && c.ld.length) {
        if (!a.odue) a.odue = a.due;
        const delay = delayForGrade(c.ld, 0);
        a.type = 3;
        a.left = c.ld.length;
        reschedLrn(delay);
        logIvl = -delay;
      }
    } else {
      a.ivl = reviewIvl(a, rating, today, fuzz, rnd);
      a.factor = Math.max(1300, a.factor + [-150, 0, 150][rating - 2]);
      a.due = today + a.ivl;
      logIvl = a.ivl;
      a.odue = 0;
      a.odid = 0;
    }
    if (rating !== 1) { a.type = 2; a.queue = 2; }
  }

  // última revisão (Anki guarda em `data`)
  try {
    const d = a.data ? JSON.parse(a.data) : {};
    d.lrt = nowSec;
    a.data = JSON.stringify(d);
  } catch { a.data = JSON.stringify({ lrt: nowSec }); }

  const logId = now.getTime();
  const existing = a.rl || [];
  let id = logId;
  const last = existing.length ? existing[existing.length - 1][0] : 0;
  if (id <= last) id = last + 1;
  const row = [id, rating, logIvl, logLast, a.factor, Math.max(0, Math.min(60000, Math.round(opts.timeMs || 0))), logType];
  a.rl = existing.concat([row]);
  a.mod = nowSec;
  a.dirty = true;
  return { anki: a, log: row };
}

/* ---------------- consultas ---------------- */

/** O cartão está para estudar agora? */
export function isAnkiDue(a, now = new Date()) {
  if (!a) return false;
  if (a.queue < 0) return false; // suspenso ou enterrado
  if (a.queue === 0) return true; // novo
  if (a.queue === 1) return a.due <= Math.floor(now.getTime() / 1000);
  return a.due <= ankiToday(a.crt, now); // revisão ou aprendizado em dias
}

/** Está em aprendizado dentro do dia (volta para o fim da fila da sessão)? */
export function isAnkiLearning(a) {
  return !!a && a.queue === 1;
}

export function formatAnkiInterval(ms) {
  if (ms < 60000) return "<1 min";
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  const h = Math.round(ms / 3600000);
  if (h < 24) return `${h} h`;
  const days = Math.round(ms / DAY_MS);
  if (days < 30) return days === 1 ? "1 dia" : `${days} dias`;
  if (days < 365) {
    const mo = Math.max(1, Math.round(days / 30));
    return mo === 1 ? "1 mês" : `${mo} meses`;
  }
  const yr = Math.round(days / 365);
  return yr === 1 ? "1 ano" : `${yr} anos`;
}

/** Texto de cada botão (tempo até a próxima vez), sem alterar o cartão. */
export function previewAnki(a, now = new Date()) {
  const out = {};
  const names = { 1: "again", 2: "hard", 3: "good", 4: "easy" };
  const today = ankiToday(a.crt, now);
  for (const r of [1, 2, 3, 4]) {
    const { anki } = answerAnki(a, r, { now, fuzz: false, rnd: () => 0 });
    let ms;
    if (anki.queue === 1) ms = Math.max(0, anki.due * 1000 - now.getTime());
    else ms = Math.max(1, anki.due - today) * DAY_MS;
    out[names[r]] = formatAnkiInterval(ms);
  }
  return out;
}

export function ankiStatusLabel(a) {
  if (!a) return "novo";
  if (a.queue === -1) return "suspenso";
  if (a.type === 0) return "novo";
  if (a.type === 1) return "aprendendo";
  if (a.type === 3) return "reaprendendo";
  return formatAnkiInterval((a.ivl || 0) * DAY_MS);
}

/** Campos derivados (caixa, data, última revisão) para a interface e as estimativas. */
export function deriveFromAnki(a, now = new Date()) {
  let box = 1;
  if (a.type === 2) box = a.ivl <= 4 ? 2 : a.ivl <= 10 ? 3 : a.ivl <= 25 ? 4 : 5;
  const dueAt = ankiDueToISO(a, now);
  let lastReview = null;
  try {
    const lrt = a.data ? JSON.parse(a.data).lrt : null;
    if (lrt) lastReview = isoOf(new Date(lrt * 1000));
  } catch { /* sem data */ }
  if (!lastReview && a.rl && a.rl.length) lastReview = isoOf(new Date(a.rl[a.rl.length - 1][0]));
  return { box, dueAt, lastReview };
}
