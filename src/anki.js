// Importação e exportação de flashcards no formato do Anki.
//  - Texto/CSV/TSV (File > Import do Anki, com cabeçalhos #separator, #html, #deck column...)
//  - Pacotes .apkg / .colpkg (baralhos completos, com ou sem progresso de revisão).
//    Exporta no formato "legado" (collection.anki2) com cartões + revlog, que todas as versões
//    atuais do Anki importam. Importa o legado e o novo (anki21b, zstd).
// As bibliotecas pesadas (JSZip, sql.js, fzstd) só são carregadas quando necessário.

import {
  readCrt, readCardProgress, readRevlog, applyProgressToCards, buildProgressForExport, makeCrt,
} from "./ankiHistory.js";
import { getImage, putImage } from "./imageStore.js";
import { sanitizeHtml } from "./richText.js";
import { confFromDconf, deriveFromAnki } from "./ankiSched.js";

export const SEP = "\x1f";
const CLOZE_TEST = /\{\{c\d+::/;
const CLOZE_RE = /\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;

/* ---------------- texto <-> html ---------------- */
function decodeEntities(s) {
  if (typeof document !== "undefined") {
    const t = document.createElement("textarea");
    t.innerHTML = s;
    return t.value;
  }
  return s
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

export function htmlToText(html) {
  if (html == null) return "";
  let s = String(html);
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(div|p|tr|h[1-6])>/gi, "\n").replace(/<li[^>]*>/gi, "• ").replace(/<\/li>/gi, "\n");
  s = s.replace(/<img[^>]*>/gi, "[imagem]").replace(/\[sound:[^\]]*\]/g, "");
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  return s.replace(/\n{3,}/g, "\n\n").trim();
}

export function textToHtml(text) {
  return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
}


/* ---------------- cartões com formatação (editor rico) ---------------- */
// Cartões criados no editor rico têm html:true e guardam HTML (imagens como app://<id>).
// Cartões antigos/importados continuam texto puro.
function sideHtmlNoImages(text, isHtml) {
  return isHtml ? String(text ?? "").replace(/<img[^>]*>/gi, "") : textToHtml(text);
}
function sideToPlain(text, isHtml) {
  return isHtml ? htmlToText(text) : String(text ?? "");
}
export function clozeToQA(field, extra = "") {
  const front = field.replace(CLOZE_RE, (_m, _n, _a, hint) => (hint ? `[${hint}]` : "[...]"));
  const back = field.replace(CLOZE_RE, (_m, _n, ans) => ans) + (extra ? `\n\n${extra}` : "");
  return { front, back };
}

/* ---------------- texto / CSV / TSV ---------------- */
const SEP_NAMES = { tab: "\t", comma: ",", semicolon: ";", space: " ", pipe: "|", colon: ":" };

function parseDelimited(body, sep) {
  const rows = [];
  let row = [];
  let field = "";
  let inQ = false;
  for (let k = 0; k < body.length; k++) {
    const c = body[k];
    if (inQ) {
      if (c === '"') {
        if (body[k + 1] === '"') { field += '"'; k++; } else inQ = false;
      } else field += c;
    } else if (c === '"' && field === "") {
      inQ = true;
    } else if (c === sep) {
      row.push(field); field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && body[k + 1] === "\n") k++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

function detectSeparator(body) {
  const lines = body.split(/\r?\n/).filter((l) => l.trim()).slice(0, 5);
  if (!lines.length) return "\t";
  for (const cand of ["\t", ";", "|", ","]) {
    if (lines.every((l) => l.includes(cand))) return cand;
  }
  for (const cand of ["\t", ";", "|", ","]) {
    if (lines[0].includes(cand)) return cand;
  }
  return null;
}

const FRONT_WORDS = ["front", "frente", "pergunta", "question", "anverso"];
const BACK_WORDS = ["back", "verso", "resposta", "answer", "reverso"];

export function parseAnkiText(raw, { defaultDeck = "Importados" } = {}) {
  const text = String(raw).replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/);
  const meta = { sep: null, html: false, deckCol: null, tagsCol: null, guidCol: null, notetypeCol: null, deck: null };
  let i = 0;
  let hasHeaders = false;
  while (i < lines.length && lines[i].startsWith("#")) {
    hasHeaders = true;
    const m = lines[i].match(/^#\s*([^:]+):\s*(.*)$/);
    if (m) {
      const key = m[1].trim().toLowerCase();
      const val = m[2].trim();
      if (key === "separator") meta.sep = SEP_NAMES[val.toLowerCase()] ?? (val.length === 1 ? val : null);
      else if (key === "html") meta.html = val.toLowerCase() === "true";
      else if (key === "deck column") meta.deckCol = Number(val) || null;
      else if (key === "tags column") meta.tagsCol = Number(val) || null;
      else if (key === "guid column") meta.guidCol = Number(val) || null;
      else if (key === "notetype column") meta.notetypeCol = Number(val) || null;
      else if (key === "deck") meta.deck = val || null;
    }
    i++;
  }
  const body = lines.slice(i).join("\n");
  const sep = meta.sep || detectSeparator(body);
  if (!sep) return { cards: [], skipped: 0, error: "Não encontrei um separador entre frente e verso (use TAB, ponto e vírgula, vírgula ou |)." };

  let rows = parseDelimited(body, sep);
  if (!hasHeaders && rows.length > 1) {
    const a = (rows[0][0] || "").trim().toLowerCase();
    const b = (rows[0][1] || "").trim().toLowerCase();
    if (FRONT_WORDS.includes(a) && BACK_WORDS.includes(b)) rows = rows.slice(1);
  }

  const special = new Set([meta.deckCol, meta.tagsCol, meta.guidCol, meta.notetypeCol].filter(Boolean));
  const cards = [];
  let skipped = 0;
  for (const r of rows) {
    const fieldCols = [];
    r.forEach((_, idx) => { if (!special.has(idx + 1)) fieldCols.push(idx); });
    const conv = (v) => (meta.html ? htmlToText(v) : String(v ?? "").trim());
    let front = conv(r[fieldCols[0]]);
    let back = conv(fieldCols.length > 1 ? r[fieldCols[1]] : "");
    if (CLOZE_TEST.test(front)) {
      const qa = clozeToQA(front, back);
      front = qa.front; back = qa.back;
    }
    if (!front || !back) { skipped++; continue; }
    const deckRaw = meta.deckCol ? String(r[meta.deckCol - 1] ?? "").trim() : "";
    const guid = meta.guidCol ? String(r[meta.guidCol - 1] ?? "").trim() : "";
    cards.push({ deck: deckRaw || meta.deck || defaultDeck, front, back, guid: guid || undefined });
  }
  return { cards, skipped };
}

function quoteField(s, forceQuote = false) {
  const v = String(s).replace(/\t/g, " ");
  if (forceQuote || /["\n\r]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export function buildAnkiText(decks, { includeDeckColumn = false } = {}) {
  const lines = ["#separator:tab", "#html:true"];
  if (includeDeckColumn) lines.push("#deck column:3");
  for (const d of decks) {
    for (const c of d.cards) {
      const front = sideHtmlNoImages(c.front, c.html);
      const cols = [quoteField(front, front.startsWith("#")), quoteField(sideHtmlNoImages(c.back, c.html))];
      if (includeDeckColumn) cols.push(quoteField(d.name));
      lines.push(cols.join("\t"));
    }
  }
  return lines.join("\n") + "\n";
}

/* ---------------- mesclar cartões importados ---------------- */
// Campos de agendamento do FSRS/caixas que deixam de valer quando o cartão passa a usar o estado real do Anki.
const OLD_SCHED_FIELDS = ["fsrs", "due", "stability", "difficulty", "elapsed_days", "scheduled_days", "learning_steps", "reps", "lapses", "state", "last_review"];

// Guarda no baralho o que a exportação precisa para devolver o pacote como o Anki espera.
function attachDeckMeta(deck, c, meta) {
  if (!c.anki) return;
  if (c.ankiDeck && !deck.ankiDid) { deck.ankiDid = c.anki.did; deck.ankiName = c.ankiDeck; }
  const model = meta && meta.models ? meta.models[c.anki.mid] : null;
  if (model) deck.ankiModels = { ...(deck.ankiModels || {}), [c.anki.mid]: model };
}

/**
 * Junta os cartões importados aos baralhos. Cartão vindo de .apkg que já existe no app (mesmo GUID)
 * é ATUALIZADO com o estado real do Anki (agendamento, histórico e conteúdo); os demais são
 * adicionados, ignorando repetidos (mesma frente e verso).
 */
export function mergeImportedCards(decks, cards, makeId, meta = {}) {
  const out = decks.map((d) => ({ ...d, cards: [...d.cards] }));
  const seen = new Map();
  const keyOf = (c) => `${c.front}\u0000${c.back}`;
  const setFor = (deck) => {
    if (!seen.has(deck.id)) seen.set(deck.id, new Set(deck.cards.map(keyOf)));
    return seen.get(deck.id);
  };
  const byGuid = new Map();
  out.forEach((d, di) => d.cards.forEach((c, ci) => { if (c.guid) byGuid.set(c.guid, [di, ci]); }));
  // índice dos baralhos por nome (sem diferenciar maiúsculas): evita varrer a lista a cada cartão
  const deckIndex = new Map();
  out.forEach((d, i) => { const k = d.name.toLowerCase(); if (!deckIndex.has(k)) deckIndex.set(k, i); });
  let added = 0;
  let dup = 0;
  let updated = 0;
  const touched = new Set();
  for (const c of cards) {
    if (c.anki && c.guid && byGuid.has(c.guid)) {
      const [di, ci] = byGuid.get(c.guid);
      const old = out[di].cards[ci];
      const merged = { ...old, front: c.front, back: c.back, html: !!c.html, anki: c.anki, box: c.box || 1, dueAt: c.dueAt || null, lastReview: c.lastReview || null };
      OLD_SCHED_FIELDS.forEach((k) => { delete merged[k]; });
      out[di].cards[ci] = merged;
      seen.delete(out[di].id);
      attachDeckMeta(out[di], c, meta);
      touched.add(out[di].id);
      updated++;
      continue;
    }
    const name = (c.deck || "Importados").trim() || "Importados";
    const lower = name.toLowerCase();
    let di = deckIndex.get(lower);
    if (di === undefined) { out.push({ id: makeId(), name, cards: [] }); di = out.length - 1; deckIndex.set(lower, di); }
    const deck = out[di];
    const set = setFor(deck);
    const k = keyOf(c);
    if (set.has(k)) { dup++; continue; }
    set.add(k);
    // Cartões vindos de .apkg trazem o estado real do Anki (c.anki) e a formatação (c.html)
    const card = { id: makeId(), front: c.front, back: c.back, box: c.box || 1 };
    if (c.html) card.html = true;
    if (c.anki) card.anki = c.anki;
    if (c.dueAt) card.dueAt = c.dueAt;
    if (c.lastReview) card.lastReview = c.lastReview;
    if (c.guid) { card.guid = c.guid; byGuid.set(c.guid, [di, deck.cards.length]); }
    deck.cards.push(card);
    attachDeckMeta(deck, c, meta);
    added++;
    touched.add(deck.id);
  }
  return { decks: out, added, dup, updated, deckCount: touched.size };
}

/* ---------------- carregamento sob demanda das bibliotecas ---------------- */
const CDN = {
  jszip: "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",
  sqljs: "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-wasm.js",
  sqlBase: "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/",
  fzstd: "https://cdn.jsdelivr.net/npm/fzstd@0.1.1/umd/index.js",
};
const scriptLoads = {};
function loadScriptOnce(url) {
  if (!scriptLoads[url]) {
    scriptLoads[url] = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = url;
      s.async = true;
      s.crossOrigin = "anonymous"; // resposta com CORS: pode ser guardada no cache offline
      s.onload = resolve;
      s.onerror = () => {
        delete scriptLoads[url];
        reject(new Error("Não foi possível carregar uma biblioteca necessária. Verifique a internet e tente de novo."));
      };
      document.head.appendChild(s);
    });
  }
  return scriptLoads[url];
}
async function getJSZip() {
  if (!window.JSZip) await loadScriptOnce(CDN.jszip);
  return window.JSZip;
}
let sqlPromise = null;
function getSqlJs() {
  if (!sqlPromise) {
    sqlPromise = (async () => {
      await loadScriptOnce(CDN.sqljs);
      return window.initSqlJs({ locateFile: (f) => CDN.sqlBase + f });
    })().catch((e) => { sqlPromise = null; throw e; });
  }
  return sqlPromise;
}
async function getFzstd() {
  if (!window.fzstd) await loadScriptOnce(CDN.fzstd);
  return window.fzstd;
}

/* ---------------- leitura de coleção Anki (SQLite) ---------------- */
function rowsOf(db, sql) {
  const res = db.exec(sql);
  if (!res || !res.length) return [];
  const { columns, values } = res[0];
  return values.map((v) => {
    const o = {};
    columns.forEach((c, i) => { o[c] = v[i]; });
    return o;
  });
}
const normDeck = (n) => String(n ?? "").split(SEP).join("::").trim();

/* ---- estado real do Anki (cartão importado guarda o agendamento original) ---- */
export function hashStr(str) {
  let h = 0x811c9dc5;
  const s = String(str ?? "");
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

const IMG_RE = /<img\b[^>]*?\bsrc\s*=\s*(["'])(.*?)\1[^>]*>/gi;

function readJsonCol(db, column) {
  try { return JSON.parse(rowsOf(db, `SELECT ${column} FROM col`)[0][column]); } catch { return null; }
}

export function readCollection(db) {
  const tables = new Set(rowsOf(db, "SELECT name FROM sqlite_master WHERE type='table'").map((r) => r.name));
  const legacy = tables.has("col") && !tables.has("decks"); // esquema 11: decks/modelos/opções em JSON na tabela col
  const deckNames = {};
  const deckConfId = {};
  if (tables.has("decks")) {
    // Esquema novo: usa NOT INDEXED para não depender da collation "unicase" do Anki.
    try { rowsOf(db, "SELECT id, name FROM decks NOT INDEXED").forEach((r) => { deckNames[r.id] = normDeck(r.name); }); } catch { /* sem nomes */ }
  } else if (tables.has("col")) {
    try {
      const decks = readJsonCol(db, "decks") || {};
      Object.values(decks).forEach((d) => { deckNames[d.id] = normDeck(d.name); deckConfId[d.id] = d.conf; });
    } catch { /* sem nomes */ }
  }
  const dconf = legacy ? readJsonCol(db, "dconf") || {} : {};
  const models = legacy ? readJsonCol(db, "models") || {} : {};
  const crt = readCrt(db);
  const confCache = {};
  const confOfDeck = (did) => {
    const id = deckConfId[did];
    const key = String(id ?? "default");
    if (!confCache[key]) confCache[key] = confFromDconf(dconf[id] || dconf[1]);
    return confCache[key];
  };

  // cartões (primeiro cartão de cada nota) com o estado completo
  const cardByNid = new Map();
  const cardIdToNid = new Map();
  rowsOf(db, "SELECT id, nid, did, ord, mod, type, queue, due, ivl, factor, reps, lapses, left, odue, odid, flags, data FROM cards ORDER BY nid, ord").forEach((r) => {
    cardIdToNid.set(r.id, r.nid);
    if (!cardByNid.has(r.nid)) cardByNid.set(r.nid, r);
  });
  const revByCid = new Map();
  try {
    rowsOf(db, "SELECT id, cid, ease, ivl, lastIvl, factor, time, type FROM revlog ORDER BY id").forEach((r) => {
      if (!revByCid.has(r.cid)) revByCid.set(r.cid, []);
      revByCid.get(r.cid).push([r.id, r.ease, r.ivl, r.lastIvl, r.factor, r.time, r.type]);
    });
  } catch { /* sem revlog */ }

  const out = [];
  let skipped = 0;
  rowsOf(db, "SELECT id AS nid, guid, mid, mod AS nmod, tags, flds FROM notes").forEach((n) => {
    const rawParts = String(n.flds).split(SEP);
    const parts = rawParts.map(htmlToText);
    const first = parts[0] || "";
    const rest = parts.slice(1).filter(Boolean);
    const isCloze = CLOZE_TEST.test(first);
    let front;
    let back;
    if (isCloze) ({ front, back } = clozeToQA(first, rest.join("\n\n")));
    else { front = first; back = rest.join("\n\n"); }
    if (!front || !back) { skipped++; return; }
    const c = cardByNid.get(n.nid);
    const did = c ? c.did : undefined;
    const rawDeck = deckNames[did] || "Importados";
    let deck = rawDeck;
    if (deck.toLowerCase() === "default" || deck.toLowerCase() === "padrão") deck = "Importados";
    const card = { deck, front, back, nid: n.nid, guid: n.guid ? String(n.guid) : undefined };
    if (!isCloze) {
      // conteúdo com formatação: o HTML cru é convertido depois (imagens do pacote entram antes)
      card.rawFront = rawParts[0] || "";
      card.rawBack = rawParts.slice(1).filter((x) => htmlToText(x)).join("<br><br>");
    }
    if (c && crt != null) {
      card.ankiDeck = rawDeck === deck ? rawDeck : null;
      card.anki = {
        v: 1, cid: c.id, nid: n.nid, did: c.did, mid: n.mid, ord: c.ord, crt,
        type: c.type, queue: c.queue, due: c.due, ivl: c.ivl, factor: c.factor, reps: c.reps, lapses: c.lapses,
        left: c.left, odue: c.odue, odid: c.odid, flags: c.flags, data: c.data || "", mod: c.mod,
        nmod: n.nmod, tags: n.tags || "", flds: String(n.flds),
        c: confOfDeck(c.did), rl: revByCid.get(c.id) || [],
      };
    }
    out.push(card);
  });

  // Estado real: box/dueAt/lastReview derivados do estado do Anki (só para exibição e estimativas)
  const cards = out.map((c) => {
    if (!c.anki) return c;
    return { ...c, ...deriveFromAnki(c.anki) };
  });
  // cartões sem estado (esquema que não deu para ler) caem no mapeamento antigo
  let withProgress = cards.filter((c) => c.anki && (c.anki.type > 0 || c.anki.reps > 0)).length;
  if (!cards.some((c) => c.anki)) {
    try {
      const fb = applyProgressToCards(out, readCardProgress(db), readRevlog(db, cardIdToNid), readCrt(db));
      withProgress = fb.filter((c) => c.box > 1 || c.dueAt).length;
      return { cards: fb, skipped, withProgress, models };
    } catch { /* sem progresso */ }
  }
  return { cards, skipped, withProgress, models };
}

const MIME_BY_EXT = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", bmp: "image/bmp" };
const extOf = (name) => String(name).split(".").pop().toLowerCase();

function bytesToDataUrl(bytes, mime) {
  let bin = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return `data:${mime};base64,${btoa(bin)}`;
}
function dataUrlToBytes(dataUrl) {
  const b64 = String(dataUrl).split(",")[1] || "";
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}
const IMG_PREFIX = "anki_";
/** id da imagem no app -> nome do arquivo de mídia no Anki. */
export const mediaNameFromId = (id) => String(id).replace(/^anki_(?:[0-9a-f]{8}_)?/, "");

/**
 * Converte o HTML cru das notas (com as imagens do pacote) no conteúdo do cartão do app e
 * calcula a assinatura do conteúdo (`ch`), usada na exportação para saber se a nota foi editada.
 * `resolveImage(nomeDoArquivo)` devolve o id da imagem guardada no app (ou null).
 */
export async function convertImportedContent(cards, resolveImage) {
  const conv = async (html) => {
    const names = new Set();
    String(html).replace(IMG_RE, (_m, _q, src) => { names.add(src); return ""; });
    const map = {};
    for (const n of names) {
      let key = n;
      try { key = decodeURIComponent(n); } catch { /* mantém */ }
      try { map[n] = resolveImage ? await resolveImage(key) : null; } catch { map[n] = null; }
    }
    const withApp = String(html).replace(IMG_RE, (m, _q, src) => (map[src] ? `<img src="app://${map[src]}">` : "[imagem]"));
    return sanitizeHtml(withApp.replace(/\[sound:[^\]]*\]/g, ""));
  };
  for (const c of cards) {
    if (c.rawFront !== undefined) {
      try {
        const f = await conv(c.rawFront);
        const b = await conv(c.rawBack);
        if (htmlToText(f) || /<img/i.test(f)) { c.front = f; c.back = b; c.html = true; }
      } catch { /* mantém o texto simples */ }
      delete c.rawFront;
      delete c.rawBack;
    }
    if (c.anki) c.anki.ch = hashStr(c.front + SEP + c.back);
  }
  return cards;
}

export async function parseApkgFile(file, deps = {}) {
  const JSZip = deps.JSZip || (await getJSZip());
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  let name = ["collection.anki21b", "collection.anki21", "collection.anki2"].find((n) => zip.file(n));
  if (!name) throw new Error("Este arquivo não parece um pacote do Anki (.apkg/.colpkg).");
  let bytes = await zip.file(name).async("uint8array");
  if (name === "collection.anki21b") {
    const fz = deps.fzstd || (await getFzstd());
    bytes = fz.decompress(bytes);
  }
  // mídia do pacote legado: arquivo "media" = { "0": "nome.png", ... }
  let mediaIndex = {};
  try {
    const mj = zip.file("media") ? await zip.file("media").async("string") : "{}";
    const parsed = JSON.parse(mj);
    for (const [k, v] of Object.entries(parsed)) mediaIndex[v] = k;
  } catch { mediaIndex = {}; } // pacote novo (protobuf + zstd): imagens não suportadas
  const SQL = deps.SQL || (await getSqlJs());
  const db = new SQL.Database(bytes);
  let res;
  try {
    res = readCollection(db);
  } catch (e) {
    throw new Error("Não consegui ler este pacote. No Anki, exporte marcando \"Suporte para versões mais antigas do Anki\" (ou exporte como texto) e tente de novo.");
  } finally {
    try { db.close(); } catch { /* noop */ }
  }
  const savedImages = {};
  const resolveImage = async (fileName) => {
    if (savedImages[fileName] !== undefined) return savedImages[fileName];
    const entry = mediaIndex[fileName] !== undefined ? zip.file(mediaIndex[fileName]) : null;
    const mime = MIME_BY_EXT[extOf(fileName)];
    if (!entry || !mime) { savedImages[fileName] = null; return null; }
    const dataUrl = bytesToDataUrl(await entry.async("uint8array"), mime);
    let id = IMG_PREFIX + fileName;
    try {
      const ex = await getImage(id);
      if (ex && ex.dataUrl !== dataUrl) id = `${IMG_PREFIX}${hashStr(dataUrl)}_${fileName}`;
      await putImage(id, mime, dataUrl);
    } catch { savedImages[fileName] = null; return null; }
    savedImages[fileName] = id;
    return id;
  };
  await convertImportedContent(res.cards, resolveImage);
  res.imagesImported = Object.values(savedImages).filter(Boolean).length;
  return res;
}

/* ---------------- gravação de .apkg (formato legado) ---------------- */
const B91 = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-./:;<=>?@[]^_`{|}~";
function base91(n) {
  let s = "";
  do { s = B91[Number(n % 91n)] + s; n /= 91n; } while (n > 0n);
  return s;
}
async function sha1Hex(str) {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function guidFor(card) {
  if (card.guid) return card.guid;
  const h = await sha1Hex(`plano-estudos:${card.id}`);
  return base91(BigInt("0x" + h.slice(0, 16)));
}

const MODEL_ID = 1770000000001;
const SCHEMA = `
CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
CREATE INDEX ix_notes_usn on notes (usn);
CREATE INDEX ix_cards_usn on cards (usn);
CREATE INDEX ix_revlog_usn on revlog (usn);
CREATE INDEX ix_cards_nid on cards (nid);
CREATE INDEX ix_cards_sched on cards (did, queue, due);
CREATE INDEX ix_revlog_cid on revlog (cid);
CREATE INDEX ix_notes_csum on notes (csum);
`;

function deckJson(id, name, nowSec) {
  return {
    id, name, mod: nowSec, usn: -1, lrnToday: [0, 0], revToday: [0, 0], newToday: [0, 0], timeToday: [0, 0],
    collapsed: false, browserCollapsed: false, desc: "", dyn: 0, conf: 1, extendNew: 10, extendRev: 50,
  };
}

function modelJson(firstDeckId, nowSec) {
  const fld = (name, ord) => ({ name, ord, sticky: false, rtl: false, font: "Arial", size: 20, media: [] });
  return {
    id: MODEL_ID, name: "Basic (Plano de Estudos)", type: 0, mod: nowSec, usn: -1, sortf: 0, did: firstDeckId,
    tmpls: [{ name: "Card 1", ord: 0, qfmt: "{{Front}}", afmt: "{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}", bqfmt: "", bafmt: "", did: null, bfont: "", bsize: 0 }],
    flds: [fld("Front", 0), fld("Back", 1)],
    css: ".card {\n font-family: arial;\n font-size: 20px;\n text-align: center;\n color: black;\n background-color: white;\n}\n",
    latexPre: "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n",
    latexPost: "\\end{document}", latexsvg: false, req: [[0, "any", [0]]], tags: [], vers: [],
  };
}

const DCONF = {
  1: {
    autoplay: true, id: 1, lapse: { delays: [10], leechAction: 0, leechFails: 8, minInt: 1, mult: 0 }, maxTaken: 60, mod: 0, name: "Default",
    new: { bury: true, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 7], order: 1, perDay: 20, separate: true },
    replayq: true, rev: { bury: true, ease4: 1.3, fuzz: 0.05, ivlFct: 1, maxIvl: 36500, minSpace: 1, perDay: 100 }, timer: 0, usn: 0,
  },
};

/**
 * Gera um .apkg.
 * Cartões importados do Anki (card.anki) voltam com o estado REAL: mesmos ids, mesmo tipo de nota,
 * intervalo, fator, revisões, lapsos e histórico. Só os cartões revisados/editados no app depois da
 * importação saem marcados como alterados (mod = agora); os demais mantêm o `mod` original, então o
 * Anki não sobrescreve o que não mudou. Cartões criados no app usam o estado calculado pelo app.
 * @param {Array} decks
 * @param {{withHistory?: boolean}} opts  withHistory (padrão: true) inclui o progresso de revisão
 * @param {{JSZip?, SQL?, outputType?}} deps
 */
export async function buildApkgBlob(decks, opts = {}, deps = {}) {
  const withHistory = opts.withHistory !== false;
  const JSZip = deps.JSZip || (await getJSZip());
  const SQL = deps.SQL || (await getSqlJs());
  const db = new SQL.Database();
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  let seq = 0;
  const nextId = () => nowMs + 1000 + seq++;

  // estado real do Anki (só quando o progresso é exportado)
  const ankiOf = (c) => (withHistory && c.anki ? c.anki : null);
  const firstAnki = decks.flatMap((d) => d.cards).map(ankiOf).find(Boolean);
  // `due` dos cartões em revisão conta dias desde a criação da coleção (crt): usa a do Anki importado
  const crt = firstAnki ? firstAnki.crt : makeCrt();

  const origModels = {};
  decks.forEach((d) => Object.assign(origModels, d.ankiModels || {}));
  Object.assign(origModels, opts.models || {}); // modelos de outros baralhos (ao exportar só um)
  const usedDeckIds = new Set([1]);
  const deckMap = { 1: deckJson(1, "Default", nowSec) };
  const deckIds = decks.map((d, i) => {
    let id = withHistory && d.ankiDid && !usedDeckIds.has(d.ankiDid) ? d.ankiDid : nowMs + i + 1;
    while (usedDeckIds.has(id)) id += 1;
    usedDeckIds.add(id);
    // o nome original do Anki só é usado se o baralho não foi renomeado (diferença de maiúsculas não conta)
    const keepName = withHistory && d.ankiName && d.ankiName.toLowerCase() === String(d.name).toLowerCase();
    deckMap[id] = deckJson(id, keepName ? d.ankiName : d.name, nowSec);
    return id;
  });
  const firstDeck = deckIds[0] || 1;
  const progress = withHistory ? buildProgressForExport(decks, crt).byCardId : new Map();
  const usedRevIds = new Set();
  const media = new Map(); // nome do arquivo -> bytes

  // frente/verso -> HTML do Anki; imagens do app viram arquivos de mídia do pacote
  const htmlForApkg = async (text, isHtml) => {
    if (!isHtml) return textToHtml(text);
    const html = String(text ?? "");
    if (!/app:\/\//.test(html)) return html;
    const ids = Array.from(new Set(Array.from(html.matchAll(/app:\/\/([^"]+)/g)).map((m) => m[1])));
    const names = {};
    for (const id of ids) {
      try {
        const rec = await getImage(id);
        if (rec) { names[id] = mediaNameFromId(id); media.set(names[id], dataUrlToBytes(rec.dataUrl)); }
      } catch { /* sem imagem */ }
    }
    return html.replace(/<img\b[^>]*?src="app:\/\/([^"]+)"[^>]*>/gi, (m, id) => (names[id] ? `<img src="${names[id]}">` : "[imagem]"));
  };
  // imagens que as notas originais já referenciam (o Anki já tem o arquivo; só reenviamos se o app o tiver)
  const addOriginalMedia = async (rawFlds) => {
    for (const m of String(rawFlds).matchAll(IMG_RE)) {
      let n = m[2];
      try { n = decodeURIComponent(n); } catch { /* mantém */ }
      if (media.has(n)) continue;
      try {
        const rec = await getImage(IMG_PREFIX + n);
        if (rec) media.set(n, dataUrlToBytes(rec.dataUrl));
      } catch { /* sem imagem */ }
    }
  };

  let usesAppModel = false;
  const usedOrigModels = new Set();
  try {
    db.run(SCHEMA);
    db.run("BEGIN");
    const insNote = db.prepare("INSERT INTO notes VALUES (?,?,?,?,?,?,?,?,?,?,?)");
    const insCard = db.prepare("INSERT INTO cards VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
    const insRev = db.prepare("INSERT INTO revlog VALUES (?,?,?,?,?,?,?,?,?)");
    let pos = 1;
    for (let di = 0; di < decks.length; di++) {
      for (const c of decks[di].cards) {
        const a = ankiOf(c);
        const guid = await guidFor(c);
        const changed = a ? hashStr(c.front + SEP + c.back) !== a.ch : false;
        let flds;
        let mid = MODEL_ID;
        let nmod = nowSec;
        let tags = a ? a.tags || "" : "";
        const model = a ? origModels[a.mid] : null;
        if (a && model && !changed && a.flds != null) {
          // nota intacta: devolve os campos originais, no tipo de nota original
          flds = a.flds; mid = a.mid; nmod = a.nmod || nowSec;
          await addOriginalMedia(flds);
        } else {
          flds = (await htmlForApkg(c.front, c.html)) + SEP + (await htmlForApkg(c.back, c.html));
          if (a && model && !model.type && Array.isArray(model.flds) && model.flds.length === 2) mid = a.mid; // Básico editado: mantém o tipo (Cloze editado cai no tipo do app)
        }
        if (mid === MODEL_ID) usesAppModel = true; else usedOrigModels.add(String(mid));
        const frontPlain = htmlToText(flds.split(SEP)[0]);
        const csum = parseInt((await sha1Hex(frontPlain)).slice(0, 8), 16);
        const noteId = a ? a.nid : nextId();
        const cardId = a ? a.cid : nextId();
        insNote.run([noteId, guid, mid, nmod, -1, tags, flds, frontPlain, csum, 0, ""]);
        if (a) {
          let due = a.due;
          if ((a.queue === 2 || a.queue === 3) && a.crt !== crt) due += Math.round((a.crt - crt) / 86400); // outra coleção de origem
          insCard.run([cardId, noteId, deckIds[di], a.ord || 0, a.mod || nowSec, -1, a.type, a.queue, due, a.ivl, a.factor, a.reps, a.lapses, a.left || 0, a.odue || 0, a.odid || 0, a.flags || 0, a.data || ""]);
          for (const r of a.rl || []) {
            let revId = r[0];
            while (usedRevIds.has(revId)) revId += 1;
            usedRevIds.add(revId);
            insRev.run([revId, cardId, -1, r[1], r[2], r[3], r[4], r[5], r[6]]);
          }
        } else {
          const prog = progress.get(c.id) || { ivl: 0, factor: 0, type: 0, queue: 0, reps: 0, due: null, revlog: [] };
          // cartão novo: `due` é a posição na fila; em revisão: dia (desde crt) da próxima revisão
          insCard.run([cardId, noteId, deckIds[di], 0, nowSec, -1, prog.type, prog.queue, prog.due ?? pos, prog.ivl, prog.factor, prog.reps, prog.lapses || 0, 0, 0, 0, 0, ""]);
          for (const r of prog.revlog || []) {
            let revId = r.id; // horário da revisão (ms), chave primária: precisa ser único
            while (usedRevIds.has(revId)) revId += 1;
            usedRevIds.add(revId);
            insRev.run([revId, cardId, -1, r.ease, r.ivl, r.lastIvl, r.factor, r.time, r.type]);
          }
        }
        pos++;
      }
    }
    insNote.free();
    insCard.free();
    insRev.free();
    db.run("COMMIT");

    // tipos de nota: os originais do Anki (quando usados) + o do app
    const models = {};
    usedOrigModels.forEach((id) => { models[id] = origModels[id]; });
    if (usesAppModel || !Object.keys(models).length) models[MODEL_ID] = modelJson(firstDeck, nowSec);
    const curModel = Object.keys(models)[0];
    const conf = {
      activeDecks: [1], addToCur: true, collapseTime: 1200, curDeck: 1, curModel: String(curModel), dueCounts: true, estTimes: true,
      newBury: true, newSpread: 0, nextPos: 1, sortBackwards: false, sortType: "noteFld", timeLim: 0,
    };
    db.run("INSERT INTO col VALUES (1,?,?,?,11,0,0,0,?,?,?,?,?)", [
      crt, nowMs, nowMs, JSON.stringify(conf), JSON.stringify(models),
      JSON.stringify(deckMap), JSON.stringify(DCONF), "{}",
    ]);
    const bytes = db.export();
    const zip = new JSZip();
    zip.file("collection.anki2", bytes);
    const mediaJson = {};
    let mi = 0;
    for (const [name, data] of media) { zip.file(String(mi), data); mediaJson[mi] = name; mi++; }
    zip.file("media", JSON.stringify(mediaJson));
    return await zip.generateAsync({ type: deps.outputType || "blob", compression: "DEFLATE" });
  } finally {
    try { db.close(); } catch { /* noop */ }
  }
}
