// binauralLogic.js — geração de batidas binaurais via Web Audio API.
// Sem arquivos de áudio, sem tokens, sem rede: tudo sintetizado no navegador.
// Fones de ouvido são obrigatórios (o efeito depende de canais separados).

export const BINAURAL_PRESETS = {
  alfa:  { label: "Alfa",  hz: 10,  desc: "Foco relaxado, leitura, revisão" },
  beta:  { label: "Beta",  hz: 20,  desc: "Foco ativo, resolução de questões" },
  gama:  { label: "Gama",  hz: 40,  desc: "Concentração intensa, memorização" },
  theta: { label: "Theta", hz: 6,   desc: "Relaxamento, criatividade" },
  delta: { label: "Delta", hz: 3,   desc: "Sono profundo, recuperação" },
};

export const CARRIER_HZ = 200;
export const MAX_GAIN = 0.25;

export function makeBinauralState(preset = "alfa", volume = 0.4) {
  return { preset, volume, playing: false };
}

export function clampVolume(v) {
  if (v === null || v === undefined || v === "") return 0.4;
  const n = Number(v);
  if (!Number.isFinite(n)) return 0.4;
  return Math.max(0, Math.min(1, n));
}

export function frequenciesFor(beatHz) {
  const n = Number(beatHz);
  const raw = Number.isFinite(n) ? n : 10;
  const beat = Math.max(0.5, Math.min(100, raw));
  return { left: CARRIER_HZ, right: CARRIER_HZ + beat, beat };
}

export function createBinauralGraph(AudioCtor) {
  const C = AudioCtor || window.AudioContext || window.webkitAudioContext;
  if (!C) throw new Error("Web Audio API não suportada neste navegador.");
  const ctx = new C();

  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  const mkOsc = (freq, pan) => {
    const osc = ctx.createOscillator();
    const panner = ctx.createStereoPanner();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    panner.pan.value = pan;
    gain.gain.value = 0.5;
    osc.connect(gain);
    gain.connect(panner);
    panner.connect(master);
    osc.start();
    return { osc, panner, gain };
  };

  const left = mkOsc(CARRIER_HZ, -1);
  const right = mkOsc(CARRIER_HZ + 10, 1);
  return { ctx, master, left, right };
}

export function applyBinauralSettings(graph, beatHz, volume) {
  const { left, right, master, ctx } = graph;
  const f = frequenciesFor(beatHz);
  const now = ctx.currentTime;
  left.osc.frequency.setTargetAtTime(f.left, now, 0.05);
  right.osc.frequency.setTargetAtTime(f.right, now, 0.05);
  const v = clampVolume(volume) * MAX_GAIN;
  master.gain.setTargetAtTime(v, now, 0.08);
}

export function stopBinauralGraph(graph) {
  if (!graph) return;
  const { master, left, right, ctx } = graph;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setTargetAtTime(0, now, 0.08);
  setTimeout(() => {
    try { left.osc.stop(); } catch { /* já parado */ }
    try { right.osc.stop(); } catch { /* já parado */ }
    try { ctx.close(); } catch { /* já fechado */ }
  }, 400);
}
