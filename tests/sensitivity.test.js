import { describe, expect, it } from "vitest";
import { H } from "../src/config.js";
import { mouseTarget, validSens } from "../src/sensitivity.js";

describe("sensibilidade", () => {
  it("em 100% a barra segue o cursor exatamente", () => {
    for (const y of [0, 120, H / 2, 480]) expect(mouseTarget(y, 100, 400)).toBe(y);
  });
  it("mais sensível alcança o canto com menos movimento", () => {
    expect(mouseTarget(H / 4, 200, 400)).toBe(0);
  });
  it("no mínimo, a barra ainda alcança os cantos dentro da janela", () => {
    for (const reach of [250, 300, 450])
      expect(mouseTarget(H / 2 - reach, 50, reach)).toBeLessThanOrEqual(0.001);
  });
  it("ignora valores inválidos salvos", () => {
    expect(validSens(undefined)).toBe(100);
    expect(validSens(9999)).toBe(200);
  });
});
