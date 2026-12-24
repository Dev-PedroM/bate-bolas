import { describe, expect, it } from "vitest";
import { stadiumPixel } from "../src/ui/stadium.js";
import { ballAt, BALL_SLOT, logoTones, renderTitle, T, titleView } from "../src/ui/title-scene.js";

const at = (view, x, y) => view.buf[(y - view.oy) * view.gw + (x - view.ox)];

describe("abertura", () => {
  it("a bola sacada termina no lugar do O", () => {
    const b = ballAt(T.encaixe);
    expect(b.x).toBeCloseTo(BALL_SLOT.x);
    expect(b.y).toBeCloseTo(BALL_SLOT.y);
    expect(b.r).toBeCloseTo(BALL_SLOT.r);
  });
  it("o nome só aparece completo no fim", () => {
    const view = titleView(1280, 760);
    renderTitle(1, view);
    expect(at(view, 46, 9)).toBe(0);
    renderTitle(T.menu, view);
    expect(at(view, 46, 9)).toBe(1); // topo do B de BATE
    expect(at(view, 54, 26)).toBe(1); // topo do B de BOLAS
  });
  it("a bola continua girando no menu", () => {
    const view = titleView(1280, 760);
    renderTitle(T.menu + 5, view);
    const before = view.buf.slice();
    renderTitle(T.menu + 6, view);
    expect(view.buf).not.toEqual(before);
  });
  it("não quebra com a janela sem tamanho nem no celular", () => {
    for (const [w, h] of [
      [0, 0],
      [390, 844],
      [812, 375],
    ]) {
      const view = titleView(w, h);
      for (const t of [0, T.saque, T.perto, T.encaixe, 9]) renderTitle(t, view);
      expect(view.buf.every(Number.isFinite)).toBe(true);
    }
  });
});

describe("logo pequena", () => {
  it("cabe na área desenhada e tem a bola no lugar do O", () => {
    const tones = logoTones();
    expect(Math.min(...tones.map((p) => p[1]))).toBe(9);
    expect(Math.max(...tones.map((p) => p[1]))).toBeLessThan(9 + 34);
    expect(Math.max(...tones.map((p) => p[0]))).toBeLessThan(10 + 137);
    expect(tones.some(([x, y]) => x === 73 && y === 36)).toBe(true);
  });
});

describe("estádio", () => {
  it("tem holofote nos dois lados e torcida no meio", () => {
    expect(stadiumPixel(6, 5, 160, 95)).toBe(true);
    expect(stadiumPixel(153, 5, 160, 95)).toBe(true);
    let lit = 0;
    for (let x = 0; x < 160; x++) if (stadiumPixel(x, 48, 160, 95)) lit++;
    expect(lit).toBeGreaterThan(60);
  });
});
