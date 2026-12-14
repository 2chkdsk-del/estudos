// binauralLogic.test.js — lógica do som binaural (Web Audio API mockada)
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  BINAURAL_PRESETS, CARRIER_HZ, MAX_GAIN,
  makeBinauralState, clampVolume, frequenciesFor,
  createBinauralGraph, applyBinauralSettings, stopBinauralGraph,
} from "./binauralLogic.js";

/* Mock mínimo da Web Audio API */
class MockParam {
  constructor(v = 0) { this.value = v; this.events = []; }
  setTargetAtTime(target, start, tc) {
    this.events.push({ target, start, tc });
    this.value = target;
  }
  cancelScheduledValues() { this.events = []; }
}
class MockNode {
  constructor(ctx) { this.ctx = ctx; this.destinations = []; }
  connect(dst) { this.destinations.push(dst); return dst; }
}
class MockGain extends MockNode {
  constructor(ctx) { super(ctx); this.gain = new MockParam(1); }
}
class MockOscillator extends MockNode {
  constructor(ctx) {
    super(ctx);
    this.type = "sine";
    this.frequency = new MockParam(440);
    this.started = false;
    this.stopped = false;
  }
  start() { this.started = true; }
  stop() { this.stopped = true; }
}
class MockPanner extends MockNode {
  constructor(ctx) { super(ctx); this.pan = new MockParam(0); }
}
class MockAudioContext {
  constructor() {
    this.currentTime = 0;
    this.destination = new MockNode(this);
    this.closed = false;
  }
  createGain() { return new MockGain(this); }
  createOscillator() { return new MockOscillator(this); }
  createStereoPanner() { return new MockPanner(this); }
  close() { this.closed = true; return Promise.resolve(); }
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("presets", () => {
  it("inclui as faixas clássicas com Hz corretos", () => {
    expect(BINAURAL_PRESETS.alfa.hz).toBe(10);
    expect(BINAURAL_PRESETS.beta.hz).toBe(20);
    expect(BINAURAL_PRESETS.gama.hz).toBe(40);
    expect(BINAURAL_PRESETS.theta.hz).toBe(6);
    expect(BINAURAL_PRESETS.delta.hz).toBe(3);
  });
  it("todos os presets têm label e descrição", () => {
    for (const p of Object.values(BINAURAL_PRESETS)) {
      expect(typeof p.label).toBe("string");
      expect(p.label.length).toBeGreaterThan(0);
      expect(typeof p.desc).toBe("string");
    }
  });
  it("CARRIER_HZ e MAX_GAIN fazem sentido", () => {
    expect(CARRIER_HZ).toBeGreaterThanOrEqual(100);
    expect(CARRIER_HZ).toBeLessThanOrEqual(500);
    expect(MAX_GAIN).toBeGreaterThan(0);
    expect(MAX_GAIN).toBeLessThanOrEqual(0.5);
  });
});

describe("makeBinauralState / clampVolume", () => {
  it("cria estado com defaults seguros", () => {
    const s = makeBinauralState();
    expect(s.preset).toBe("alfa");
    expect(s.volume).toBe(0.4);
    expect(s.playing).toBe(false);
  });
  it("aceita preset e volume iniciais", () => {
    const s = makeBinauralState("gama", 0.7);
    expect(s.preset).toBe("gama");
    expect(s.volume).toBe(0.7);
  });
  it("clampVolume prende no intervalo [0, 1]", () => {
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(0)).toBe(0);
    expect(clampVolume(0.5)).toBe(0.5);
    expect(clampVolume(1)).toBe(1);
    expect(clampVolume(2)).toBe(1);
  });
  it("clampVolume trata NaN, null e undefined", () => {
    expect(clampVolume(NaN)).toBe(0.4);
    expect(clampVolume(null)).toBe(0.4);
    expect(clampVolume(undefined)).toBe(0.4);
    expect(clampVolume("0.3")).toBe(0.3);
  });
});

describe("frequenciesFor", () => {
  it("gera par L/R com diferença = beat", () => {
    for (const hz of [3, 6, 10, 20, 40]) {
      const f = frequenciesFor(hz);
      expect(f.left).toBe(CARRIER_HZ);
      expect(f.right).toBe(CARRIER_HZ + hz);
      expect(f.right - f.left).toBe(hz);
    }
  });
  it("nunca gera batida abaixo de 0,5 Hz nem acima de 100 Hz", () => {
    expect(frequenciesFor(-5).beat).toBe(0.5);
    expect(frequenciesFor(0).beat).toBe(0.5);
    expect(frequenciesFor(500).beat).toBe(100);
    expect(frequenciesFor(NaN).beat).toBe(10);
  });
});

describe("createBinauralGraph", () => {
  it("cria ctx, master, dois osciladores e dois panners", () => {
    const g = createBinauralGraph(MockAudioContext);
    expect(g.ctx).toBeInstanceOf(MockAudioContext);
    expect(g.master).toBeInstanceOf(MockGain);
    expect(g.left.osc).toBeInstanceOf(MockOscillator);
    expect(g.right.osc).toBeInstanceOf(MockOscillator);
    expect(g.left.panner).toBeInstanceOf(MockPanner);
    expect(g.right.panner).toBeInstanceOf(MockPanner);
  });
  it("panners apontam para extremos opostos (-1 e +1)", () => {
    const g = createBinauralGraph(MockAudioContext);
    expect(g.left.panner.pan.value).toBe(-1);
    expect(g.right.panner.pan.value).toBe(1);
  });
  it("osciladores iniciam com as frequências padrão", () => {
    const g = createBinauralGraph(MockAudioContext);
    expect(g.left.osc.frequency.value).toBe(CARRIER_HZ);
    expect(g.right.osc.frequency.value).toBe(CARRIER_HZ + 10);
  });
  it("osciladores são iniciados e master começa mudo", () => {
    const g = createBinauralGraph(MockAudioContext);
    expect(g.left.osc.started).toBe(true);
    expect(g.right.osc.started).toBe(true);
    expect(g.master.gain.value).toBe(0);
  });
  it("lança erro se Web Audio não existir", () => {
    const original = global.window;
    global.window = {};
    try {
      expect(() => createBinauralGraph()).toThrow(/Web Audio API não suportada/);
    } finally {
      global.window = original;
    }
  });
});

describe("applyBinauralSettings", () => {
  it("ajusta frequências e volume do master", () => {
    const g = createBinauralGraph(MockAudioContext);
    applyBinauralSettings(g, 20, 0.5);
    expect(g.left.osc.frequency.value).toBe(CARRIER_HZ);
    expect(g.right.osc.frequency.value).toBe(CARRIER_HZ + 20);
    expect(g.master.gain.value).toBeCloseTo(0.5 * MAX_GAIN, 5);
  });
  it("respeita o teto MAX_GAIN mesmo com volume 1", () => {
    const g = createBinauralGraph(MockAudioContext);
    applyBinauralSettings(g, 10, 1);
    expect(g.master.gain.value).toBeCloseTo(MAX_GAIN, 5);
  });
  it("volume inválido cai no padrão 0.4", () => {
    const g = createBinauralGraph(MockAudioContext);
    applyBinauralSettings(g, 10, NaN);
    expect(g.master.gain.value).toBeCloseTo(0.4 * MAX_GAIN, 5);
  });
  it("trocar de preset muda a frequência do ouvido direito", () => {
    const g = createBinauralGraph(MockAudioContext);
    applyBinauralSettings(g, 3, 0.4);
    expect(g.right.osc.frequency.value).toBe(CARRIER_HZ + 3);
    applyBinauralSettings(g, 40, 0.4);
    expect(g.right.osc.frequency.value).toBe(CARRIER_HZ + 40);
  });
});

describe("stopBinauralGraph", () => {
  it("para os osciladores e fecha o contexto após o fade-out", () => {
    const g = createBinauralGraph(MockAudioContext);
    applyBinauralSettings(g, 10, 0.5);
    stopBinauralGraph(g);
    expect(g.master.gain.value).toBe(0);
    expect(g.left.osc.stopped).toBe(false);
    vi.advanceTimersByTime(500);
    expect(g.left.osc.stopped).toBe(true);
    expect(g.right.osc.stopped).toBe(true);
    expect(g.ctx.closed).toBe(true);
  });
  it("não quebra se chamar stop duas vezes", () => {
    const g = createBinauralGraph(MockAudioContext);
    stopBinauralGraph(g);
    vi.advanceTimersByTime(500);
    expect(() => stopBinauralGraph(g)).not.toThrow();
  });
  it("não quebra se receber null/undefined", () => {
    expect(() => stopBinauralGraph(null)).not.toThrow();
    expect(() => stopBinauralGraph(undefined)).not.toThrow();
  });
});
