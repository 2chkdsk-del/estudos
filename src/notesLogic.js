// notesLogic.js — lógica pura dos lembretes rápidos (post-it global).
// Sem dependências, roda igual no navegador e no Node.

export const NOTES_STORAGE_KEY = "plano-estudos:quick-notes";

export function makeNote(text, now = Date.now()) {
  return {
    id: `note_${now}_${Math.random().toString(36).slice(2, 8)}`,
    text: String(text || "").trim(),
    done: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeNotes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((n) => n && typeof n === "object")
    .map((n) => ({
      id: String(n.id || `note_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`),
      text: String(n.text || "").trim(),
      done: !!n.done,
      createdAt: Number(n.createdAt) || Date.now(),
      updatedAt: Number(n.updatedAt) || Date.now(),
    }))
    .filter((n) => n.text.length > 0);
}

export function addNote(notes, text, now = Date.now()) {
  const t = String(text || "").trim();
  if (!t) return { notes, added: null };
  const note = makeNote(t, now);
  return { notes: [note, ...notes], added: note };
}

export function toggleNoteDone(notes, id, now = Date.now()) {
  return notes.map((n) => (n.id === id ? { ...n, done: !n.done, updatedAt: now } : n));
}

export function updateNoteText(notes, id, text, now = Date.now()) {
  const t = String(text || "").trim();
  if (!t) return notes;
  return notes.map((n) => (n.id === id ? { ...n, text: t, updatedAt: now } : n));
}

export function removeNote(notes, id) {
  return notes.filter((n) => n.id !== id);
}

export function clearDoneNotes(notes) {
  return notes.filter((n) => !n.done);
}

// Ordena: abertos primeiro (mais recentes no topo), concluídos no fim (mais antigos no topo).
export function sortNotes(notes) {
  return [...notes].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.done) return a.createdAt - b.createdAt;
    return b.createdAt - a.createdAt;
  });
}

export function countOpen(notes) {
  return notes.filter((n) => !n.done).length;
}

export function loadNotes(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(NOTES_STORAGE_KEY);
    return raw ? normalizeNotes(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function saveNotes(notes, storage = typeof localStorage !== "undefined" ? localStorage : null) {
  if (!storage) return false;
  try {
    storage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch {
    return false;
  }
}
