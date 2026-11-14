// Help.jsx
// Tutorial dentro do app: painel "Como usar esta aba" (em cada aba) e a aba "Ajuda" completa.
import React, { useEffect, useMemo, useState } from "react";
import { HelpCircle, ChevronDown, Search, Lightbulb, AlertTriangle, ArrowRight, X } from "lucide-react";
import { HELP_SECTIONS, HELP_BY_KEY } from "./helpContent.js";

const COLORS = {
  bg: "#0F1826",
  bg2: "#0B121D",
  card: "#16233A",
  cardBorder: "#233350",
  text: "#EDEFF2",
  sub: "#93A2BA",
  gold: "#C9A24B",
  rose: "#D6685C",
  teal: "#3FA796",
};

const SEEN_KEY = "plano-estudos:help-seen";

function readSeen() {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}") || {}; } catch { return {}; }
}
function markSeen(tabKey) {
  try {
    const s = readSeen();
    if (s[tabKey]) return;
    s[tabKey] = true;
    localStorage.setItem(SEEN_KEY, JSON.stringify(s));
  } catch { /* sem localStorage: ignora */ }
}

const normalize = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function blockText(b) {
  if (b.p) return b.p;
  if (b.tip) return b.tip;
  if (b.warn) return b.warn;
  if (b.steps) return b.steps.join(" ");
  if (b.list) return b.list.join(" ");
  return "";
}
function itemText(item) {
  return normalize(item.title + " " + item.blocks.map(blockText).join(" "));
}

/* ---------- Renderização dos blocos de conteúdo ---------- */
function Blocks({ blocks }) {
  return (
    <div className="space-y-2 text-xs leading-relaxed" style={{ color: COLORS.sub }}>
      {blocks.map((b, i) => {
        if (b.p) return <p key={i}>{b.p}</p>;
        if (b.steps) {
          return (
            <ol key={i} className="space-y-1.5">
              {b.steps.map((s, j) => (
                <li key={j} className="flex gap-2">
                  <span
                    className="shrink-0 w-4 h-4 mt-0.5 rounded-full text-[10px] font-mono flex items-center justify-center"
                    style={{ background: COLORS.gold, color: "#12203A" }}
                  >
                    {j + 1}
                  </span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          );
        }
        if (b.list) {
          return (
            <ul key={i} className="space-y-1">
              {b.list.map((s, j) => (
                <li key={j} className="flex gap-2">
                  <span className="shrink-0" style={{ color: COLORS.gold }}>•</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          );
        }
        if (b.tip || b.warn) {
          const warn = !!b.warn;
          const Icon = warn ? AlertTriangle : Lightbulb;
          const color = warn ? COLORS.rose : COLORS.gold;
          return (
            <div
              key={i}
              className="flex gap-2 rounded-lg p-2.5 border"
              style={{ background: COLORS.bg2, borderColor: `${color}55`, color: COLORS.text }}
            >
              <Icon size={14} className="shrink-0 mt-0.5" style={{ color }} />
              <span>{b.tip || b.warn}</span>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}

/* ---------- Item sanfonado (uma função) ---------- */
function HelpItem({ item, open, onToggle }) {
  return (
    <div className="rounded-lg border" style={{ borderColor: COLORS.cardBorder, background: open ? COLORS.bg2 : "transparent" }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className="text-sm font-medium" style={{ color: COLORS.text }}>{item.title}</span>
        <ChevronDown
          size={15}
          style={{ color: COLORS.sub, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }}
          className="shrink-0"
        />
      </button>
      {open && (
        <div className="px-3 pb-3">
          <Blocks blocks={item.blocks} />
        </div>
      )}
    </div>
  );
}

/* ---------- Painel "Como usar esta aba" (topo de cada aba) ---------- */
export function TabHelp({ tabKey, onOpenFull }) {
  const section = HELP_BY_KEY[tabKey];
  const [open, setOpen] = useState(false);
  const [openItems, setOpenItems] = useState(() => new Set());
  const [seen, setSeen] = useState(() => !!readSeen()[tabKey]);

  if (!section) return null;

  const toggleOpen = () => {
    setOpen((o) => !o);
    if (!seen) { markSeen(tabKey); setSeen(true); }
  };
  const toggleItem = (id) =>
    setOpenItems((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  return (
    <div className="mb-4" data-testid="tab-help">
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        className="w-full flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors"
        style={{ background: open ? COLORS.card : "transparent", borderColor: open ? COLORS.gold : COLORS.cardBorder }}
      >
        <HelpCircle size={16} style={{ color: COLORS.gold }} className="shrink-0" />
        <span className="text-xs font-medium flex-1" style={{ color: COLORS.text }}>
          Como usar esta aba
          <span className="font-normal" style={{ color: COLORS.sub }}> · {section.items.length} {section.items.length === 1 ? "função explicada" : "funções explicadas"}</span>
        </span>
        {!seen && (
          <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded" style={{ background: COLORS.gold, color: "#12203A" }}>
            novo
          </span>
        )}
        <ChevronDown size={15} style={{ color: COLORS.sub, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
      </button>

      {open && (
        <div className="mt-2 rounded-xl border p-3 space-y-2" style={{ background: COLORS.card, borderColor: COLORS.cardBorder }}>
          <p className="text-xs" style={{ color: COLORS.sub }}>{section.intro}</p>
          {section.items.map((it) => (
            <HelpItem key={it.id} item={it} open={openItems.has(it.id)} onToggle={() => toggleItem(it.id)} />
          ))}
          {onOpenFull && (
            <button
              type="button"
              onClick={() => onOpenFull(tabKey)}
              className="inline-flex items-center gap-1.5 text-xs font-medium pt-1"
              style={{ color: COLORS.gold }}
            >
              Abrir o tutorial completo <ArrowRight size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Aba "Ajuda": tutorial completo com busca ---------- */
export function TutorialScreen({ focus, onGoTab }) {
  const focusKey = focus && focus.key;
  const [query, setQuery] = useState("");
  const [openSections, setOpenSections] = useState(() => new Set([focusKey || "geral"]));
  const [openItems, setOpenItems] = useState(() => new Set());

  const q = normalize(query.trim());
  const searching = q.length >= 2;

  // Seções e itens que passam pela busca
  const visible = useMemo(() => {
    return HELP_SECTIONS.map((s) => {
      if (!searching) return { section: s, items: s.items };
      const sectionMatch = normalize(s.title).includes(q);
      const items = sectionMatch ? s.items : s.items.filter((it) => itemText(it).includes(q));
      return { section: s, items };
    }).filter((v) => v.items.length > 0);
  }, [q, searching]);

  const scrollToSection = (key) => {
    requestAnimationFrame(() => {
      const el = document.getElementById(`help-sec-${key}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  // Vindo do botão "Abrir o tutorial completo" de uma aba
  useEffect(() => {
    if (!focusKey) return;
    setOpenSections((prev) => new Set(prev).add(focusKey));
    scrollToSection(focusKey);
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSection = (key) =>
    setOpenSections((prev) => {
      const n = new Set(prev);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });
  const toggleItem = (id) =>
    setOpenItems((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  return (
    <div className="space-y-4" data-testid="tutorial-screen">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <HelpCircle size={18} style={{ color: COLORS.gold }} />
          <h2 className="font-display text-xl">Tutorial completo</h2>
        </div>
        <p className="text-xs" style={{ color: COLORS.sub }}>
          Explicação de cada função do app. Toque numa seção para abrir e use a busca para achar um assunto.
        </p>
      </div>

      {/* Busca */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: COLORS.sub }} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar no tutorial (ex.: backup, streak, PDF)…"
          className="w-full rounded-lg pl-9 pr-9 py-2 text-sm outline-none border"
          style={{ background: COLORS.bg2, borderColor: COLORS.cardBorder, color: COLORS.text }}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Limpar busca"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1"
            style={{ color: COLORS.sub }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Atalhos para as seções */}
      {!searching && (
        <div className="flex flex-wrap gap-1.5">
          {HELP_SECTIONS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                setOpenSections((prev) => new Set(prev).add(s.key));
                scrollToSection(s.key);
              }}
              className="text-[11px] px-2.5 py-1 rounded-full border"
              style={{ borderColor: COLORS.cardBorder, color: COLORS.sub }}
            >
              {s.short}
            </button>
          ))}
        </div>
      )}

      {searching && visible.length === 0 && (
        <p className="text-sm py-6 text-center" style={{ color: COLORS.sub }}>
          Nada encontrado para "{query}". Tente outra palavra.
        </p>
      )}

      {/* Seções */}
      {visible.map(({ section, items }) => {
        const open = searching || openSections.has(section.key);
        return (
          <section
            key={section.key}
            id={`help-sec-${section.key}`}
            className="rounded-xl border scroll-mt-16"
            style={{ background: COLORS.card, borderColor: COLORS.cardBorder }}
          >
            <button
              type="button"
              onClick={() => !searching && toggleSection(section.key)}
              aria-expanded={open}
              className="w-full flex items-center justify-between gap-2 p-4 text-left"
            >
              <span>
                <span className="block font-display text-base" style={{ color: COLORS.text }}>{section.title}</span>
                <span className="block text-[11px] mt-0.5" style={{ color: COLORS.sub }}>
                  {items.length} {items.length === 1 ? "tópico" : "tópicos"}
                </span>
              </span>
              {!searching && (
                <ChevronDown
                  size={16}
                  style={{ color: COLORS.sub, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }}
                  className="shrink-0"
                />
              )}
            </button>
            {open && (
              <div className="px-4 pb-4 space-y-2">
                <p className="text-xs" style={{ color: COLORS.sub }}>{section.intro}</p>
                {items.map((it) => (
                  <HelpItem
                    key={it.id}
                    item={it}
                    open={searching || openItems.has(it.id)}
                    onToggle={() => toggleItem(it.id)}
                  />
                ))}
                {section.tab && onGoTab && (
                  <button
                    type="button"
                    onClick={() => onGoTab(section.key)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium pt-1"
                    style={{ color: COLORS.gold }}
                  >
                    Ir para a aba {section.short} <ArrowRight size={13} />
                  </button>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
