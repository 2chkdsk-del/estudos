// notesLogic.test.js — lógica dos lembretes rápidos
import { describe, it, expect, beforeEach } from "vitest";
import {
  NOTES_STORAGE_KEY, makeNote, normalizeNotes, addNote, toggleNoteDone,
  updateNoteText, removeNote, clearDoneNotes, sortNotes, countOpen,
  loadNotes, saveNotes,
} from "./notesLogic.js";

const T0 = 1_700_000_000_000;

describe("makeNote", () => {
  it("cria com id único, texto limpo e flags iniciais", () => {
    const n = makeNote("  revisar crase  ", T0);
    expect(n.text).toBe("revisar crase");
    expect(n.done).toBe(false);
    expect(n.createdAt).toBe(T0);
    expect(n.updatedAt).toBe(T0);
    expect(n.id).toMatch(/^note_/);
  });
  it("dois notes criados no mesmo ms têm ids diferentes", () => {
    const a = makeNote("a", T0);
    const b = makeNote("b", T0);
    expect(a.id).not.toBe(b.id);
  });
});

describe("normalizeNotes", () => {
  it("descarta itens sem texto", () => {
    const out = normalizeNotes([
      { id: "1", text: "ok", done: false, createdAt: T0 },
      { id: "2", text: "   ", done: false, createdAt: T0 },
      { id: "3", text: null, done: false, createdAt: T0 },
      null,
      "lixo",
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].text).toBe("ok");
  });
  it("corrige tipos inválidos", () => {
    const out = normalizeNotes([{ id: 1, text: 42, done: "sim", createdAt: "abc" }]);
    expect(out[0].text).toBe("42");
    expect(out[0].done).toBe(true);
    expect(typeof out[0].createdAt).toBe("number");
  });
  it("retorna [] para não-array", () => {
    expect(normalizeNotes(null)).toEqual([]);
    expect(normalizeNotes(undefined)).toEqual([]);
    expect(normalizeNotes({})).toEqual([]);
    expect(normalizeNotes("abc")).toEqual([]);
  });
});

describe("addNote", () => {
  it("adiciona no topo", () => {
    const { notes, added } = addNote([], "primeiro", T0);
    expect(notes).toHaveLength(1);
    expect(added.text).toBe("primeiro");
    const { notes: n2 } = addNote(notes, "segundo", T0 + 1);
    expect(n2[0].text).toBe("segundo");
    expect(n2[1].text).toBe("primeiro");
  });
  it("ignora texto vazio", () => {
    const r = addNote([], "   ");
    expect(r.added).toBe(null);
  });
});

describe("toggleNoteDone", () => {
  it("marca e desmarca", () => {
    const { notes } = addNote([], "x", T0);
    const n1 = toggleNoteDone(notes, notes[0].id, T0 + 10);
    expect(n1[0].done).toBe(true);
    expect(n1[0].updatedAt).toBe(T0 + 10);
    const n2 = toggleNoteDone(n1, notes[0].id, T0 + 20);
    expect(n2[0].done).toBe(false);
  });
  it("não quebra em id inexistente", () => {
    const { notes } = addNote([], "x", T0);
    expect(toggleNoteDone(notes, "nao-existe")).toEqual(notes);
  });
});

describe("updateNoteText", () => {
  it("atualiza o texto e o updatedAt", () => {
    const { notes } = addNote([], "velho", T0);
    const out = updateNoteText(notes, notes[0].id, "  novo  ", T0 + 5);
    expect(out[0].text).toBe("novo");
    expect(out[0].updatedAt).toBe(T0 + 5);
  });
  it("ignora texto vazio", () => {
    const { notes } = addNote([], "velho", T0);
    expect(updateNoteText(notes, notes[0].id, "   ")).toEqual(notes);
  });
});

describe("removeNote / clearDoneNotes", () => {
  it("remove pelo id", () => {
    const a = addNote([], "a", T0).notes;
    const b = addNote(a, "b", T0 + 1).notes;
    const out = removeNote(b, b[0].id);
    expect(out).toHaveLength(1);
    expect(out[0].text).toBe("a");
  });
  it("clearDoneNotes preserva os abertos", () => {
    let notes = addNote([], "a", T0).notes;
    notes = addNote(notes, "b", T0 + 1).notes;
    notes = toggleNoteDone(notes, notes[0].id);
    const out = clearDoneNotes(notes);
    expect(out).toHaveLength(1);
    expect(out[0].text).toBe("a");
  });
});

describe("sortNotes", () => {
  it("abertos antes de concluídos", () => {
    const a = addNote([], "aberto", T0).notes;
    const b = addNote(a, "feito", T0 + 1).notes;
    const c = toggleNoteDone(b, b[0].id);
    const out = sortNotes(c);
    expect(out[0].done).toBe(false);
    expect(out[1].done).toBe(true);
  });
  it("abertos: mais recentes primeiro", () => {
    let n = addNote([], "velho", T0).notes;
    n = addNote(n, "novo", T0 + 100).notes;
    const out = sortNotes(n);
    expect(out[0].text).toBe("novo");
  });
  it("concluídos: mais antigos primeiro", () => {
    let n = addNote([], "a", T0).notes;
    n = addNote(n, "b", T0 + 100).notes;
    n = toggleNoteDone(n, n[0].id); // b concluído primeiro
    n = toggleNoteDone(n, n[1].id); // a concluído depois
    const out = sortNotes(n);
    expect(out[0].text).toBe("a"); // a (mais antigo) primeiro
  });
});

describe("countOpen", () => {
  it("conta só os não concluídos", () => {
    let n = addNote([], "a", T0).notes;
    n = addNote(n, "b", T0 + 1).notes;
    expect(countOpen(n)).toBe(2);
    n = toggleNoteDone(n, n[0].id);
    expect(countOpen(n)).toBe(1);
  });
});

describe("loadNotes / saveNotes", () => {
  let store;
  beforeEach(() => {
    store = (() => {
      const m = new Map();
      return {
        getItem: (k) => (m.has(k) ? m.get(k) : null),
        setItem: (k, v) => m.set(k, v),
      };
    })();
  });
  it("round-trip", () => {
    const { notes } = addNote([], "teste", T0);
    saveNotes(notes, store);
    const loaded = loadNotes(store);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].text).toBe("teste");
  });
  it("chave correta no storage", () => {
    saveNotes([{ id: "x", text: "y", done: false, createdAt: 1, updatedAt: 1 }], store);
    expect(store.getItem(NOTES_STORAGE_KEY)).toContain('"text":"y"');
  });
  it("storage corrompido retorna []", () => {
    store.setItem(NOTES_STORAGE_KEY, "não é json");
    expect(loadNotes(store)).toEqual([]);
  });
  it("storage indisponível retorna []", () => {
    expect(loadNotes(null)).toEqual([]);
  });
  it("saveNotes falha silenciosamente", () => {
    const bad = { setItem: () => { throw new Error("quota"); } };
    expect(saveNotes([{ id: "x", text: "y", done: false, createdAt: 1, updatedAt: 1 }], bad)).toBe(false);
  });
});
