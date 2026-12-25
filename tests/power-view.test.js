import { beforeEach, describe, expect, it } from "vitest";
import { POWERS } from "../src/config.js";
import { startMatch } from "../src/game/match.js";
import { collectOrb, gainPermanent } from "../src/game/powers.js";
import { S } from "../src/state.js";
import { ICONS, iconUrl } from "../src/ui/power-art.js";
import { activeCards, drawAura, drawCards, drawOrb } from "../src/ui/power-view.js";
import { chooseLevel, enterMode } from "../src/ui/screens.js";

const play = (mode, level) => {
  enterMode(mode);
  chooseLevel(level);
  startMatch();
};
const sides = () => activeCards().map((c) => [c.k, c.side]);

describe("desenhos dos poderes", () => {
  it("todo poder tem o seu, com 16 por 16 pixels", () => {
    for (const k of Object.keys(POWERS)) {
      expect([k, ICONS[k]?.length]).toEqual([k, 16]);
      for (const row of ICONS[k]) expect([k, row]).toEqual([k, expect.stringMatching(/^[#.]{16}$/)]);
      expect(iconUrl(k)).toContain("data:image/svg+xml");
    }
  });
});

describe("cartões", () => {
  beforeEach(() => (S.noPowers = false));
  it("ficam do lado de quem pegou, e os que valem para os dois ficam no centro", () => {
    play("pvp", "medio");
    S.orb = { x: 1, y: 1, k: "forca", life: 9 };
    collectOrb(1);
    expect(sides()).toEqual([["forca", 1]]);
    S.orb = { x: 1, y: 1, k: "dobro", life: 9 };
    collectOrb(0);
    expect(sides()).toEqual([["dobro", -1]]);
  });
  it("no extremo, mostram todos os que valem até o fim", () => {
    play("pvp", "extremo");
    gainPermanent("some", 0);
    gainPermanent("isca", 1);
    gainPermanent("turbo", 1);
    expect(sides()).toEqual([
      ["some", 0],
      ["isca", 1],
      ["turbo", -1],
    ]);
  });
  it("desenham todos os poderes, a roleta e o golden point sem erro", () => {
    const ctx = document.createElement("canvas").getContext("2d");
    const at = (ms) => {
      drawAura(ctx, ["#fff", "#000"], ms);
      drawOrb(ctx, ["#fff", "#000"], ms);
      drawCards(ctx, ["#fff", "#000"], ms, 378);
    };
    let ms = 1000;
    for (const k of Object.keys(POWERS)) {
      play("arcade", "medio");
      for (const life of [15, 14.8, 8, 2.5, 0.4]) {
        S.orb = { x: 300, y: 200, k, life };
        expect(() => at((ms += 16))).not.toThrow();
      }
      collectOrb(0);
      for (let i = 0; i < 60; i++) expect(() => at((ms += 16))).not.toThrow();
    }
  });
});
