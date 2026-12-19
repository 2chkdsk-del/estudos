import { describe, it, expect } from "vitest";
import { needsPreWrap } from "./richText.js";

describe("needsPreWrap", () => {
  it("liga para texto digitado com quebras de linha", () => {
    expect(needsPreWrap("Linha 1\n\nLinha 2")).toBe(true);
    expect(needsPreWrap("<b>Título</b>\nCorpo")).toBe(true);
  });
  it("não liga sem quebras de linha", () => {
    expect(needsPreWrap("Texto simples")).toBe(false);
    expect(needsPreWrap("")).toBe(false);
  });
  it("não liga quando já há tags de bloco (cartões do Anki)", () => {
    expect(needsPreWrap("a<br>b\n")).toBe(false);
    expect(needsPreWrap("<div>a</div>\n<div>b</div>")).toBe(false);
  });
  it("ignora listas do editor e mantém as quebras do texto ao redor", () => {
    expect(needsPreWrap("Intro\n<ul><li>a</li><li>b</li></ul>")).toBe(true);
    expect(needsPreWrap("<ul><li>a</li></ul>")).toBe(false);
  });
});
