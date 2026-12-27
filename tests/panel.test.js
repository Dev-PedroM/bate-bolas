import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../src/dev/panel.js";
import { S } from "../src/state.js";
import { drawLogo, logoBall } from "../src/ui/logo.js";
import { showScreen } from "../src/ui/screens.js";
import { BALL_SLOT, renderTitle, T, titleBall, titleView } from "../src/ui/title-scene.js";

const el = (id) => document.getElementById(id);
const isOpen = () => !el("dev").hidden;
const place = (id, x, y, width, height) => {
  el(id).getBoundingClientRect = () => new DOMRect(x, y, width, height);
};
let now = 5000;
const tap = (x, y, target = el("home"), wait = 200) => {
  now += wait;
  const at = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 };
  target.dispatchEvent(new MouseEvent("pointerdown", at));
  target.dispatchEvent(new MouseEvent("click", at));
};
const taps = (n, ...where) => {
  for (let i = 0; i < n; i++) tap(...where);
};

beforeEach(() => {
  now += 5000;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  el("dev").hidden = true;
  tap(0, 0); // esquece os toques do teste anterior
});
afterEach(() => vi.restoreAllMocks());

describe("três toques na bola do nome, na tela inicial", () => {
  const screen = (w, h) => {
    Object.assign(window, { innerWidth: w, innerHeight: h });
    place("title", 0, 0, w, h);
    showScreen("home");
    el("home").dataset.step = "menu";
    const b = titleBall(w, h);
    return [b.x * w, b.y * h];
  };
  const SIZES = [
    [390, 844],
    [360, 640],
    [812, 375],
    [1280, 720],
  ];

  it("a posição é a da bola desenhada, em qualquer tela", () => {
    for (const [w, h] of SIZES) {
      const view = titleView(w, h);
      const [x, y] = screen(w, h);
      expect((x / w) * view.gw + view.ox).toBeCloseTo(BALL_SLOT.x + 0.5);
      expect((y / h) * view.gh + view.oy).toBeCloseTo(BALL_SLOT.y + 0.5);
      // e ali há mesmo uma bola: quase tudo aceso em volta do centro
      renderTitle(T.menu, view);
      const cx = Math.floor((x / w) * view.gw);
      const cy = Math.floor((y / h) * view.gh);
      let lit = 0;
      for (let j = -4; j <= 4; j++)
        for (let i = -4; i <= 4; i++) lit += view.buf[(cy + j) * view.gw + cx + i] > 0.1;
      expect(lit).toBe(81);
    }
  });
  it("três abrem e mais três fecham; dois não abrem", () => {
    for (const [w, h] of SIZES) {
      const at = screen(w, h);
      taps(2, ...at);
      expect(isOpen()).toBe(false);
      tap(...at);
      expect(isOpen()).toBe(true);
      taps(2, ...at);
      expect(isOpen()).toBe(true);
      tap(...at);
      expect(isOpen()).toBe(false);
    }
  });
  it("três fora da bola não abrem, nem dois nela e um fora", () => {
    const [x, y] = screen(390, 844);
    taps(3, x, y + 80);
    taps(2, x, y);
    tap(x + 90, y);
    tap(x, y);
    expect(isOpen()).toBe(false);
  });
  it("três toques devagar não abrem", () => {
    const at = screen(390, 844);
    for (let i = 0; i < 5; i++) tap(...at, el("home"), 500);
    expect(isOpen()).toBe(false);
  });
  it("a área tem pelo menos 48 px, mesmo com a bola menor", () => {
    const [x, y] = screen(200, 300); // bola com 28 px
    taps(3, x + 23, y - 23);
    expect(isOpen()).toBe(true);
  });
  it("antes do menu não vale, e um botão nunca conta como a bola", () => {
    const at = screen(390, 844);
    el("home").dataset.step = "start";
    taps(3, ...at);
    el("home").dataset.step = "menu";
    taps(3, ...at, document.querySelector('[data-m="arcade"]').cloneNode());
    expect(isOpen()).toBe(false);
  });
  it("o clique do terceiro toque não chega a nenhum botão, e o seguinte chega", () => {
    const at = screen(390, 844);
    const clicked = vi.fn();
    el("home").addEventListener("click", clicked);
    taps(3, ...at);
    expect(clicked).toHaveBeenCalledTimes(2);
    tap(1, 1);
    expect(clicked).toHaveBeenCalledTimes(3);
    el("home").removeEventListener("click", clicked);
  });
});

describe("três toques na bola da logo ou no placar, na partida", () => {
  for (const [name, area, columns, width] of [
    ["larga", 900, 137, 274],
    ["estreita", 370, 88, 100],
  ])
    it(`logo ${name}: abre com três, não com dois nem fora dela`, () => {
      Object.defineProperty(el("logo").closest("header"), "clientWidth", { configurable: true, value: area });
      showScreen("game");
      drawLogo();
      expect(el("logo").width).toBe(columns);
      const height = (width * 34) / columns;
      place("logo", 20, 10, width, height);
      const b = logoBall();
      const at = [20 + b.x * width, 10 + b.y * height, el("logo")];
      taps(3, at[0] + 60, at[1], at[2]);
      taps(2, ...at);
      expect(isOpen()).toBe(false);
      tap(...at);
      expect(isOpen()).toBe(true);
    });
  it("com a logo escondida (celular deitado), vale o placar", () => {
    showScreen("game");
    place("logo", 0, 0, 0, 0);
    place("score", 10, 6, 180, 30);
    taps(3, 0, 200, el("area"));
    taps(3, 260, 20, el("score"));
    taps(2, 100, 20, el("score"));
    expect(isOpen()).toBe(false);
    tap(100, 20, el("score"));
    expect(isOpen()).toBe(true);
    taps(3, 100, 20, el("score"));
    expect(isOpen()).toBe(false);
    taps(3, 100, 20, el("menu")); // um botão por cima do placar continua sendo só um botão
    expect(isOpen()).toBe(false);
  });
});

describe("abrir e fechar de outros jeitos", () => {
  it("F2 continua funcionando, e o botão Fechar fecha", () => {
    showScreen("home");
    const f2 = () => dispatchEvent(new KeyboardEvent("keydown", { key: "F2" }));
    f2();
    expect(isOpen()).toBe(true);
    f2();
    expect(isOpen()).toBe(false);
    f2();
    el("dev").querySelector("[data-close]").click();
    expect([isOpen(), S.screen]).toEqual([false, "home"]);
  });
});
