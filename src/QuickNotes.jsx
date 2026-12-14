import React, { useEffect, useRef, useState } from "react";
import { StickyNote, Plus, Check, X, Trash2, Pencil, CheckCheck } from "lucide-react";
import {
  loadNotes, saveNotes, addNote, toggleNoteDone, updateNoteText,
  removeNote, clearDoneNotes, sortNotes, countOpen,
} from "./notesLogic.js";

const COLORS = {
  bg: "#0F1826", bg2: "#0B121D", card: "#16233A", cardBorder: "#233350",
  text: "#EDEFF2", sub: "#93A2BA", gold: "#C9A24B", rose: "#D6685C", teal: "#3FA796",
};

export default function QuickNotes() {
  const [notes, setNotes] = useState(() => loadNotes());
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState("");
  const inputRef = useRef(null);
  const editRef = useRef(null);
  const openRef = useRef(false);
  openRef.current = open;

  useEffect(() => { saveNotes(notes); }, [notes]);

  // Atalhos: "N" (fora de campo de texto) abre/fecha o painel; Esc fecha
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (e.key === "Escape" && openRef.current && !typing) { setOpen(false); return; }
      if (e.key.toLowerCase() !== "n" || typing) return;
      e.preventDefault();
      setOpen((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) inputRef.current.focus();
  }, [open]);

  useEffect(() => {
    if (editingId && editRef.current) {
      editRef.current.focus();
      editRef.current.setSelectionRange(editingText.length, editingText.length);
    }
  }, [editingId]); // eslint-disable-line

  const submitDraft = () => {
    const t = draft.trim();
    if (!t) return;
    setNotes((prev) => addNote(prev, t).notes);
    setDraft("");
  };

  const onDraftKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitDraft(); }
    else if (e.key === "Escape") { if (draft) setDraft(""); else setOpen(false); }
  };

  const startEdit = (n) => { setEditingId(n.id); setEditingText(n.text); };
  const cancelEdit = () => { setEditingId(null); setEditingText(""); };
  const saveEdit = () => {
    if (!editingId) return;
    setNotes((prev) => updateNoteText(prev, editingId, editingText));
    cancelEdit();
  };
  const onEditKey = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveEdit(); }
    else if (e.key === "Escape") cancelEdit();
  };

  const sorted = sortNotes(notes);
  const openCount = countOpen(notes);
  const doneCount = notes.length - openCount;

  return (
    <>
      {/* Chip flutuante — aparece sempre que o painel está fechado */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Lembretes rápidos (tecla N)"
          className="fixed bottom-32 right-4 z-[60] flex items-center gap-2 rounded-full border px-3 py-2 shadow-lg"
          style={{
            background: COLORS.card,
            borderColor: openCount > 0 ? COLORS.gold : COLORS.cardBorder,
            color: COLORS.text,
          }}
        >
          <StickyNote size={14} style={{ color: COLORS.gold }} />
          {openCount > 0 && (
            <span className="font-mono text-xs" style={{ color: COLORS.gold }}>
              {openCount}
            </span>
          )}
          <span className="text-[10px] uppercase tracking-widest" style={{ color: COLORS.sub }}>
            notas
          </span>
        </button>
      )}

      {/* Painel lateral */}
      {open && (
        <div
          className="fixed inset-0 z-[75] flex justify-end"
          style={{ background: "rgba(5,10,18,0.6)", backdropFilter: "blur(4px)" }}
          onClick={() => setOpen(false)}
        >
          <div
            className="h-full w-full max-w-sm flex flex-col border-l"
            style={{ background: COLORS.card, borderColor: COLORS.cardBorder }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho */}
            <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: COLORS.cardBorder }}>
              <StickyNote size={16} style={{ color: COLORS.gold }} />
              <h2 className="font-display text-base">Lembretes rápidos</h2>
              <span className="text-[10px] font-mono" style={{ color: COLORS.sub }}>
                {openCount} aberto{openCount === 1 ? "" : "s"}
                {doneCount > 0 && ` · ${doneCount} concluído${doneCount === 1 ? "" : "s"}`}
              </span>
              <div className="flex-1" />
              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={() => setNotes((prev) => clearDoneNotes(prev))}
                  title="Limpar concluídos"
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px]"
                  style={{ color: COLORS.sub, border: `1px solid ${COLORS.cardBorder}` }}
                >
                  <CheckCheck size={11} /> limpar
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Fechar (Esc)"
                className="p-1"
                style={{ color: COLORS.sub }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Campo de adicionar */}
            <div className="px-4 py-3 border-b" style={{ borderColor: COLORS.cardBorder }}>
              <div className="flex gap-2">
                <textarea
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onDraftKey}
                  placeholder="Escreva um lembrete… (Enter para salvar, Shift+Enter para quebrar linha)"
                  rows={2}
                  className="flex-1 resize-none rounded-lg px-3 py-2 text-sm outline-none border"
                  style={{ background: COLORS.bg2, borderColor: COLORS.cardBorder, color: COLORS.text }}
                />
                <button
                  type="button"
                  onClick={submitDraft}
                  disabled={!draft.trim()}
                  title="Salvar"
                  className="self-end rounded-lg px-3 py-2 text-sm font-medium"
                  style={{
                    background: draft.trim() ? COLORS.gold : COLORS.cardBorder,
                    color: "#12203A",
                    opacity: draft.trim() ? 1 : 0.5,
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* Lista */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
              {sorted.length === 0 && (
                <p className="text-xs text-center py-8" style={{ color: COLORS.sub }}>
                  Nenhum lembrete. Escreva algo acima para começar.
                </p>
              )}
              {sorted.map((n) => {
                const isEditing = editingId === n.id;
                return (
                  <div
                    key={n.id}
                    className="rounded-lg border p-2.5"
                    style={{
                      background: COLORS.bg2,
                      borderColor: n.done ? COLORS.cardBorder : COLORS.gold + "55",
                      opacity: n.done ? 0.6 : 1,
                    }}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          ref={editRef}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onKeyDown={onEditKey}
                          rows={3}
                          className="w-full resize-none rounded px-2 py-1.5 text-sm outline-none border"
                          style={{ background: COLORS.card, borderColor: COLORS.gold, color: COLORS.text }}
                        />
                        <div className="flex gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={cancelEdit}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]"
                            style={{ color: COLORS.sub }}
                          >
                            <X size={11} /> cancelar
                          </button>
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium"
                            style={{ background: COLORS.teal, color: "#0B121D" }}
                          >
                            <Check size={11} /> salvar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          onClick={() => setNotes((prev) => toggleNoteDone(prev, n.id))}
                          title={n.done ? "Reabrir" : "Concluir"}
                          className="mt-0.5 shrink-0 rounded p-0.5"
                          style={{ color: n.done ? COLORS.teal : COLORS.sub }}
                        >
                          {n.done ? <Check size={15} /> : <span className="inline-block h-[15px] w-[15px] rounded border" style={{ borderColor: COLORS.sub }} />}
                        </button>
                        <p
                          className="flex-1 text-sm whitespace-pre-wrap break-words"
                          style={{
                            color: COLORS.text,
                            textDecoration: n.done ? "line-through" : "none",
                          }}
                        >
                          {n.text}
                        </p>
                        <div className="flex gap-0.5 shrink-0">
                          {!n.done && (
                            <button
                              type="button"
                              onClick={() => startEdit(n)}
                              title="Editar"
                              className="p-1 rounded"
                              style={{ color: COLORS.sub }}
                            >
                              <Pencil size={12} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setNotes((prev) => removeNote(prev, n.id))}
                            title="Apagar"
                            className="p-1 rounded"
                            style={{ color: COLORS.rose }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="mt-1 text-[10px] font-mono" style={{ color: COLORS.sub }}>
                      {new Date(n.createdAt).toLocaleDateString("pt-BR")}
                      {n.updatedAt !== n.createdAt && ` · editado ${new Date(n.updatedAt).toLocaleDateString("pt-BR")}`}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-4 py-2 border-t text-[10px]" style={{ borderColor: COLORS.cardBorder, color: COLORS.sub }}>
              Salvo no seu aparelho. Nada é enviado para a internet.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
