// pomodoroLogic.test.js
import { describe, it, expect } from "vitest";
import { makePomoState, pomoStart, pomoAdvance, POMO_LATE_MS } from "./pomodoroLogic.js";

const SETTINGS = { work: 25, short: 5, long: 15, cyclesUntilLong: 4 };
const T0 = 1_700_000_000_000;
const running = () => pomoStart(makePomoState(SETTINGS), T0);

describe("pomoAdvance", () => {
  it("antes do fim não muda nada", () => {
    const r = pomoAdvance(running(), T0 + 60_000, SETTINGS);
    expect(r.changed).toBe(false);
    expect(r.alert).toBe(null);
  });
  it("com o app aberto, o descanso começa no fim exato do foco", () => {
    const end = T0 + 25 * 60000;
    const r = pomoAdvance(running(), end + 300, SETTINGS);
    expect(r.state.mode).toBe("short");
    expect(r.state.endAt).toBe(end + 5 * 60000);
    expect(r.alert.kind).toBe("focus-done");
    expect(r.alert.lateMs).toBe(0);
  });
  it("app em segundo plano: o descanso começa na volta, com o tempo cheio", () => {
    const end = T0 + 25 * 60000;
    const back = end + 4 * 60000; // voltou 4 min depois
    const r = pomoAdvance(running(), back, SETTINGS);
    expect(r.state.mode).toBe("short");
    expect(r.state.running).toBe(true);
    expect(r.state.endAt).toBe(back + 5 * 60000);
    expect(r.alert.kind).toBe("focus-done");
    expect(r.alert.lateMs).toBe(4 * 60000);
  });
  it("voltar muito depois ainda mostra o alerta de foco concluído (não pula para o fim do descanso)", () => {
    const back = T0 + 25 * 60000 + 40 * 60000;
    const r = pomoAdvance(running(), back, SETTINGS);
    expect(r.alert.kind).toBe("focus-done");
    expect(r.state.mode).toBe("short");
    expect(r.state.endAt).toBe(back + 5 * 60000);
  });
  it("fim do descanso para o timer e informa o atraso", () => {
    const start = { ...makePomoState(SETTINGS), mode: "short", running: true, endAt: T0, remainingMs: 300000, cycles: 1 };
    const r = pomoAdvance(start, T0 + 2 * 60000, SETTINGS);
    expect(r.state.running).toBe(false);
    expect(r.state.mode).toBe("work");
    expect(r.alert.kind).toBe("break-done");
    expect(r.alert.lateMs).toBe(2 * 60000);
  });
  it("4º foco leva à pausa longa", () => {
    const s = { ...running(), cycles: 3 };
    expect(pomoAdvance(s, s.endAt + 100, SETTINGS).state.mode).toBe("long");
  });
  it("atraso pequeno (< limite) não conta como segundo plano", () => {
    const s = running();
    const r = pomoAdvance(s, s.endAt + POMO_LATE_MS - 1, SETTINGS);
    expect(r.alert.lateMs).toBe(0);
    expect(r.state.endAt).toBe(s.endAt + 5 * 60000);
  });
});
