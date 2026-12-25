import { describe, expect, it } from "vitest";
import { LENGTH, midi, steps } from "../src/music-score.js";

describe("música", () => {
  it("lê os nomes das notas", () => {
    expect([midi("A4"), midi("C#5"), midi("Bb4")]).toEqual([69, 73, 70]);
  });
  it("o loop tem 20 compassos e bateria do começo ao fim", () => {
    expect(LENGTH).toBe(320);
    for (let bar = 0; bar < 20; bar++) expect(steps[bar * 16].some((e) => e.v === "kick")).toBe(true);
  });
  it("as rebatidas alternam os lados", () => {
    const sides = steps
      .flat()
      .filter((e) => e.v === "hit")
      .map((e) => Math.sign(e.p));
    sides.forEach((s, i) => expect(s).toBe(i % 2 ? 1 : -1));
  });
});
