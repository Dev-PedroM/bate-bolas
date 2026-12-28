import { describe, expect, it } from "vitest";
import { OPPONENTS } from "../src/config.js";
import { makeSheet } from "../src/ui/scenery-kit.js";
import { SCENES } from "../src/ui/scenery.js";
import { chooseScene, OPACITY, sceneCell, validOpacity } from "../src/ui/stadium.js";
import { S } from "../src/state.js";

const mood = (o) => ({
  beats: 8.4,
  beat: 0.5,
  heard: () => ({ age: 0.1, n: 60 }),
  hype: 0,
  scorer: 0,
  still: false,
  calm: false,
  score: [3, 2],
  damage: 0,
  since: () => -1,
  struck: () => -1,
  thunder: 99,
  strike: 99,
  won: -1,
  winner: undefined,
  up: false,
  jump: () => 0,
  ...o,
});

it("em tela cheia, o cenário encolhe para a quadra maior não cobrir os lados", () => {
  expect(sceneCell(1920, 945, 417)).toBeCloseTo(945 / 122); // janela normal: a altura manda
  expect(340 / sceneCell(1920, 1080, 340)).toBeCloseTo(52); // tela cheia: as mesmas colunas de cada lado
  expect(sceneCell(800, 380)).toBeCloseTo(380 / 122); // celular deitado
  expect(sceneCell(390, 800)).toBeCloseTo(390 / 110); // e em pé
});

describe("cenários da campanha", () => {
  it("cada oponente tem o seu", () => {
    for (const o of OPPONENTS) expect([o.m, !!SCENES[o.m]]).toEqual([o.m, true]);
  });
  it.each(Object.keys(SCENES))("%s desenha em qualquer tela, sem ofuscar a bola", (k) => {
    for (const [w, h] of [
      [256, 122],
      [110, 238],
      [264, 122],
      [40, 40],
    ]) {
      const s = makeSheet(w, h);
      SCENES[k].still(s);
      for (const m of [
        mood(),
        mood({ still: true, score: [6, 6] }),
        mood({ hype: 0.6, up: true, damage: 1, jump: () => 2, since: (p) => 3 - p / 2 }),
        mood({ won: 1.4, winner: 0, score: [7, 1], since: () => 2 }),
        mood({ winner: 1, score: [1, 7] }),
      ])
        for (let t = 0; t < 12; t += 1.7) SCENES[k].live(s, t, { ...m, beats: t * 2.3 });
      expect(s.buf.every((v) => v >= 0 && v <= 0.85)).toBe(true);
      // média baixa: fundo discreto (a de 40 por 40 só confere que nada quebra)
      if (w > 40) expect(s.buf.reduce((a, v) => a + v, 0) / s.buf.length).toBeLessThan(0.2);
      expect(s.buf.some((v) => v > 0.1)).toBe(true);
    }
  });
});

describe("ruínas do JOSÉLIO", () => {
  // o que muda no desenho, em cada lado da tela, bem depois de o jogador chegar a n pontos
  const changed = (n) => {
    const draw = (points) => {
      const s = makeSheet(205, 122);
      SCENES.joselio.still(s);
      const heard = () => ({ age: 99 });
      SCENES.joselio.live(s, 20, mood({ heard, since: (p) => (p <= points ? 9 : -1) }));
      return s.buf;
    };
    const [before, after] = [draw(n - 1), draw(n)];
    const sides = [0, 0];
    before.forEach((v, i) => {
      if (Math.abs(v - after[i]) > 0.01) sides[i % 205 < 102 ? 0 : 1]++;
    });
    return sides;
  };
  it("cada ponto derruba um pedaço, só do lado certo", () => {
    for (const [n, side] of [
      [1, 0],
      [2, 1],
      [3, 0],
      [4, 1],
      [5, 0],
      [6, 1],
    ]) {
      const sides = changed(n);
      expect([n, sides[side] > 100, sides[1 - side]]).toEqual([n, true, 0]);
    }
    expect(Math.min(...changed(7))).toBeGreaterThan(50); // o último, dos dois lados
  });
});

describe("cenário de cada modo", () => {
  it("treino, duelo e online, campanha e menu", () => {
    const at = (screen, mode, rival = null) => {
      Object.assign(S, { screen, mode, rival });
      return chooseScene();
    };
    expect(at("game", "arcade")).toBe("treino");
    expect(at("game", "pvp")).toBe("arena"); // o ONLINE usa este mesmo modo
    expect(at("game", "camp", "negao")).toBe("negao");
    expect(at("home", "pvp")).toBe(null);
    expect(SCENES.treino && SCENES.arena).toBeTruthy();
  });
});

describe("opacidade do fundo", () => {
  const el = (id) => document.getElementById(id);
  it("a barra muda o fundo na hora e guarda a escolha", () => {
    expect(el("opac-v").textContent).toBe(`${OPACITY}%`);
    el("opac").value = 60;
    el("opac").oninput();
    expect(el("stadium").style.opacity).toBe("0.6");
    expect(el("opac-v").textContent).toBe("60%");
    expect(localStorage.getItem("bb-opac")).toBe("60");
  });
  it("ignora valores inválidos salvos", () => {
    expect([undefined, "x", -5, 300, 0].map(validOpacity)).toEqual([OPACITY, OPACITY, 0, 100, 0]);
  });
});
