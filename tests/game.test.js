import { beforeEach, describe, expect, it } from "vitest";
import { GOLDEN_CHANCE, H, LEVELS, OPPONENTS, W } from "../src/config.js";
import { predictLanding } from "../src/game/ai.js";
import { scorePoint, step } from "../src/game/engine.js";
import { startMatch } from "../src/game/match.js";
import { collectOrb, gainPermanent, spawnOrb } from "../src/game/powers.js";
import { barHeight, isHidden, powerPool } from "../src/game/rules.js";
import { S } from "../src/state.js";
import { chooseLevel, enterMode } from "../src/ui/screens.js";

const play = (mode, level) => {
  enterMode(mode);
  if (level) chooseLevel(level);
  startMatch();
};
beforeEach(() => {
  localStorage.clear();
  Object.assign(S, { stage: 0, sound: false, noPowers: false });
});

describe("bola", () => {
  it("prevê a chegada em linha reta e com quique", () => {
    expect(predictLanding(250, 0, 1).y).toBe(250);
    const { y } = predictLanding(250, 1000, 1);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(H);
  });
  it("uma partida simulada sempre chega ao fim", () => {
    play("arcade", "facil");
    for (let i = 0; i < 240 * 600 && S.phase === "play"; i++) step(1 / 240);
    expect(S.phase).toBe("end");
  });
});

describe("pontuação", () => {
  it("vence quem chega a 7", () => {
    play("arcade", "medio");
    S.score = [6, 3];
    scorePoint(0);
    expect(S.phase).toBe("end");
    expect(S.score).toEqual([7, 3]);
  });
  it("golden point encerra no próximo ponto", () => {
    play("arcade", "medio");
    S.orb = { x: 0, y: 0, k: "golden", life: 1 };
    collectOrb(0);
    scorePoint(1);
    expect(S.phase).toBe("end");
  });
  it("ponto mortal: perder encerra, vencer vira x2", () => {
    play("arcade", "extremo");
    gainPermanent("mortal", 0);
    scorePoint(0);
    expect(S.phase).toBe("play");
    expect(S.permanent.dobro).toBeTruthy();
    play("arcade", "extremo");
    gainPermanent("mortal", 0);
    scorePoint(1);
    expect(S.phase).toBe("end");
  });
});

describe("poderes", () => {
  it("inverter rival só existe no PvP", () => {
    play("arcade", "medio");
    expect(powerPool()).not.toContain("invert");
    play("pvp", "medio");
    expect(powerPool()).toContain("invert");
  });
  it("no extremo não repete o que já saiu", () => {
    play("arcade", "extremo");
    S.drawn = ["turbo"];
    expect(powerPool()).not.toContain("turbo");
  });
  it("barra fantasma some 2 segundos a cada 10", () => {
    play("arcade", "extremo");
    gainPermanent("some", 0);
    const hidden = Array.from({ length: 20 }, (_, t) => ((S.permanent.some.t = t + 0.5), isHidden(1)));
    expect(hidden.filter(Boolean)).toHaveLength(4);
    expect(isHidden(0)).toBe(false);
  });
  it("barra miragem triplica só com a bola no outro campo", () => {
    play("arcade", "extremo");
    gainPermanent("miragem", 0);
    S.ball.x = W - 100;
    expect(barHeight(0)).toBe(LEVELS.extremo.me * 3);
    S.ball.x = 100;
    expect(barHeight(0)).toBe(LEVELS.extremo.me);
  });
  it("golden point aparece na chance configurada", () => {
    play("arcade", "medio");
    let n = 0;
    for (let i = 0; i < 40000; i++) {
      spawnOrb();
      if (S.orb.k === "golden") n++;
    }
    expect(n / 40000).toBeGreaterThan(GOLDEN_CHANCE * 0.7);
    expect(n / 40000).toBeLessThan(GOLDEN_CHANCE * 1.3);
  });
});

describe("campanha", () => {
  it("vencer avança e perder volta ao início", () => {
    play("camp");
    S.score = [6, 0];
    scorePoint(0);
    expect(S.stage).toBe(1);
    S.playAction();
    startMatch();
    expect(localStorage.getItem("bb-camp2")).toBe("-1");
    S.score = [0, 6];
    scorePoint(1);
    expect(S.stage).toBe(0);
  });
  it("o último oponente leva à tela de campeão", () => {
    S.stage = OPPONENTS.length - 1;
    play("camp");
    S.score = [6, 0];
    scorePoint(0);
    expect(S.screen).toBe("champ");
  });
});
