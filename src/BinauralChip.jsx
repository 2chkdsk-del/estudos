import React, { useEffect, useRef, useState, useCallback } from "react";
import { Headphones, Play, Pause, Volume2, VolumeX, X, AlertTriangle, Coffee } from "lucide-react";
import {
  BINAURAL_PRESETS, makeBinauralState, clampVolume,
  createBinauralGraph, applyBinauralSettings, stopBinauralGraph,
} from "./binauralLogic.js";

const COLORS = {
  bg: "#0F1826", bg2: "#0B121D", card: "#16233A", cardBorder: "#233350",
  text: "#EDEFF2", sub: "#93A2BA", gold: "#C9A24B", rose: "#D6685C", teal: "#3FA796",
};

const STORAGE_KEY = "plano-estudos:binaural";
const SAFETY_KEY = "plano-estudos:binaural-safety-ack";
const USAGE_LIMIT_MS = 45 * 60 * 1000; // 45 min

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const base = makeBinauralState();
      return {
        ...base,
        preset: BINAURAL_PRESETS[saved.preset] ? saved.preset : base.preset,
        volume: clampVolume(saved.volume),
        playing: false,
      };
    }
  } catch { /* ignore */ }
  return makeBinauralState();
}
function saveState(s) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ preset: s.preset, volume: s.volume }));
  } catch { /* ignore */ }
}
function safetyAcknowledged() {
  try { return localStorage.getItem(SAFETY_KEY) === "1"; } catch { return false; }
}
function acknowledgeSafety() {
  try { localStorage.setItem(SAFETY_KEY, "1"); } catch { /* ignore */ }
}

export default function BinauralChip() {
  const [state, setState] = useState(loadState);
  const [open, setOpen] = useState(false);
  const [showSafety, setShowSafety] = useState(false);
  const [usageWarning, setUsageWarning] = useState(false);
  const [error, setError] = useState("");
  const graphRef = useRef(null);
  const startedAtRef = useRef(null);

  useEffect(() => { saveState(state); }, [state.preset, state.volume]); // eslint-disable-line
  useEffect(() => () => stopBinauralGraph(graphRef.current), []);

  const doPlay = useCallback(() => {
    setError("");
    try {
      if (!graphRef.current) graphRef.current = createBinauralGraph();
      // navegadores podem deixar o áudio "suspenso" até um gesto do usuário
      if (graphRef.current.ctx.state === "suspended" && graphRef.current.ctx.resume) graphRef.current.ctx.resume().catch(() => {});
      const preset = BINAURAL_PRESETS[state.preset] || BINAURAL_PRESETS.alfa;
      applyBinauralSettings(graphRef.current, preset.hz, state.volume);
      setState((s) => ({ ...s, playing: true }));
      if (!startedAtRef.current) startedAtRef.current = Date.now();
    } catch (e) {
      setError(e.message || "Não foi possível iniciar o áudio.");
      setOpen(true);
    }
  }, [state.preset, state.volume]);

  const play = useCallback(() => {
    if (!safetyAcknowledged()) { setShowSafety(true); return; }
    doPlay();
  }, [doPlay]);

  const confirmSafety = () => {
    acknowledgeSafety();
    setShowSafety(false);
    doPlay();
  };

  const pause = useCallback(() => {
    if (graphRef.current) applyBinauralSettings(graphRef.current, 0, 0);
    setState((s) => ({ ...s, playing: false }));
  }, []);

  const stop = useCallback(() => {
    stopBinauralGraph(graphRef.current);
    graphRef.current = null;
    startedAtRef.current = null;
    setState((s) => ({ ...s, playing: false }));
  }, []);

  const togglePlay = () => (state.playing ? pause() : play());
  const toggleMute = () => setState((s) => ({ ...s, volume: s.volume > 0 ? 0 : 0.4 }));
  const setPreset = (key) => setState((s) => ({ ...s, preset: key }));
  const setVolume = (v) => setState((s) => ({ ...s, volume: clampVolume(v) }));

  // Ajustes em tempo real
  useEffect(() => {
    if (graphRef.current && state.playing) {
      const preset = BINAURAL_PRESETS[state.preset] || BINAURAL_PRESETS.alfa;
      applyBinauralSettings(graphRef.current, preset.hz, state.volume);
    }
  }, [state.preset, state.volume, state.playing]);

  // Aviso de uso prolongado
  useEffect(() => {
    if (!state.playing) { startedAtRef.current = null; return undefined; }
    if (!startedAtRef.current) startedAtRef.current = Date.now();
    const iv = setInterval(() => {
      if (startedAtRef.current && Date.now() - startedAtRef.current >= USAGE_LIMIT_MS) {
        setUsageWarning(true);
        startedAtRef.current = null;
      }
    }, 60 * 1000);
    return () => clearInterval(iv);
  }, [state.playing]);

  // Atalho externo (BinauralQuickStart dispara este evento)
  useEffect(() => {
    const onPlay = () => play();
    window.addEventListener("binaural:play", onPlay);
    return () => window.removeEventListener("binaural:play", onPlay);
  }, [play]);

  const preset = BINAURAL_PRESETS[state.preset] || BINAURAL_PRESETS.alfa;

  return (
    <>
      {/* Chip flutuante — só aparece quando está tocando */}
      {state.playing && (
        <div className="fixed bottom-20 right-4 z-[61] flex items-center gap-1 rounded-full border px-2 py-1.5 shadow-lg"
          style={{ background: COLORS.card, borderColor: COLORS.gold }}>
          <button type="button" onClick={togglePlay} className="p-1.5 rounded-full"
            title="Pausar" style={{ color: COLORS.gold }}>
            <Pause size={14} />
          </button>
          <button type="button" onClick={toggleMute} className="p-1.5 rounded-full"
            title={state.volume === 0 ? "Ativar som" : "Silenciar"} style={{ color: COLORS.sub }}>
            {state.volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <button type="button" onClick={() => setOpen(true)}
            className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-widest"
            style={{ color: COLORS.sub }}>
            <Headphones size={12} className="inline mr-1" />
            {preset.hz} Hz
          </button>
          <button type="button" onClick={stop} className="p-1.5 rounded-full"
            title="Parar" style={{ color: COLORS.rose }}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* Painel compacto */}
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ background: "rgba(5,10,18,0.82)", backdropFilter: "blur(6px)" }}
          onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl border p-4"
            style={{ background: COLORS.card, borderColor: COLORS.cardBorder }}
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Headphones size={16} style={{ color: COLORS.gold }} />
                <h3 className="font-display text-base">Batidas binaurais</h3>
              </div>
              <button onClick={() => setOpen(false)} style={{ color: COLORS.sub }}><X size={16} /></button>
            </div>

            {/* Aviso permanente (camada 1) */}
            <div className="rounded-lg px-2.5 py-2 text-[11px] flex gap-2 mb-3"
              style={{ background: COLORS.bg2, color: COLORS.sub }}>
              <AlertTriangle size={13} className="shrink-0 mt-0.5" style={{ color: COLORS.rose }} />
              <span>
                <b style={{ color: COLORS.text }}>Use fones de ouvido</b> e volume baixo. <b style={{ color: COLORS.rose }}>Não use</b>
                {" "}se tem epilepsia, condições cardíacas, marcapasso ou está grávida. Ao sentir tontura, enjoo ou
                desconforto, <b>pare imediatamente</b>.
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mb-3">
              {Object.entries(BINAURAL_PRESETS).map(([key, p]) => {
                const active = state.preset === key;
                return (
                  <button key={key} type="button" onClick={() => setPreset(key)}
                    className="rounded-lg border px-2 py-2 text-xs font-medium"
                    style={{
                      background: active ? COLORS.gold : "transparent",
                      borderColor: active ? COLORS.gold : COLORS.cardBorder,
                      color: active ? "#12203A" : COLORS.text,
                    }}>
                    {p.label}
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] mb-3" style={{ color: COLORS.sub }}>{preset.desc}</p>

            <div className="flex items-center gap-2">
              <button type="button" onClick={togglePlay}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium"
                style={{ background: state.playing ? COLORS.rose : COLORS.teal, color: "#0B121D" }}>
                {state.playing ? <Pause size={14} /> : <Play size={14} />}
                {state.playing ? "Pausar" : "Tocar"}
              </button>
              <button type="button" onClick={toggleMute} className="p-2 rounded-lg border"
                style={{ borderColor: COLORS.cardBorder, color: COLORS.sub }}>
                {state.volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <input type="range" min="0" max="1" step="0.05"
                value={state.volume} onChange={(e) => setVolume(Number(e.target.value))}
                className="flex-1" aria-label="Volume do som binaural" />
            </div>

            {error && <p className="mt-2 text-[11px]" style={{ color: COLORS.rose }}>{error}</p>}
          </div>
        </div>
      )}

      {/* Modal de primeira vez (camada 2) */}
      {showSafety && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          style={{ background: "rgba(5,10,18,0.9)", backdropFilter: "blur(6px)" }}>
          <div className="w-full max-w-sm rounded-2xl border-2 p-5"
            style={{ background: COLORS.card, borderColor: COLORS.rose }}>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={20} style={{ color: COLORS.rose }} />
              <h3 className="font-display text-lg">Antes de ativar o som</h3>
            </div>
            <ul className="text-xs space-y-2 mb-4" style={{ color: COLORS.text }}>
              <li>• <b>Use fones de ouvido.</b> Sem eles, o efeito binaural não acontece.</li>
              <li>• <b>Comece com volume baixo.</b> Aumente só se precisar.</li>
              <li>• <b>Pare se sentir desconforto:</b> tontura, enjoo, dor de cabeça, zumbido ou irritação.</li>
              <li>• <b>Não use se você tem</b> epilepsia, condições cardíacas, marcapasso ou está grávida — consulte um médico antes.</li>
              <li>• <b>Não use por horas seguidas.</b> Faça pausas a cada 30–45 minutos.</li>
              <li>• Este som é um <b>auxílio</b>, não tratamento médico.</li>
            </ul>
            <div className="flex gap-2">
              <button onClick={confirmSafety}
                className="flex-1 rounded-lg px-3 py-2 text-sm font-medium"
                style={{ background: COLORS.rose, color: "#0B121D" }}>
                Entendi, ativar
              </button>
              <button onClick={() => setShowSafety(false)}
                className="rounded-lg px-3 py-2 text-sm"
                style={{ color: COLORS.sub }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Aviso de uso prolongado (camada 3) */}
      {usageWarning && (
        <div className="fixed bottom-36 right-4 z-[62] max-w-xs rounded-lg border p-3 text-xs"
          style={{ background: COLORS.card, borderColor: COLORS.gold, color: COLORS.text }}>
          <div className="flex gap-2">
            <Coffee size={14} style={{ color: COLORS.gold }} className="shrink-0 mt-0.5" />
            <div>
              <b>45 minutos de som contínuo.</b> Considere uma pausa de 5 min sem fones para descansar os ouvidos.
              <button onClick={() => setUsageWarning(false)} className="ml-2 underline" style={{ color: COLORS.gold }}>
                ok
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
