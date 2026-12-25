import { beforeEach, describe, expect, it } from "vitest";
import { CAMPAIGN_MUSIC, CHAMPION_INTRO } from "../src/music-campaign.js";
import { chooseTrack } from "../src/music.js";
import { S } from "../src/state.js";
import { cropFace } from "../src/ui/champion.js";
import { championView, faceBox, renderChampion, T } from "../src/ui/champion-scene.js";
import { showScreen } from "../src/ui/screens.js";

const el = (id) => document.getElementById(id);

describe("cena do campeão", () => {
  const views = [
    [1280, 720],
    [390, 844],
    [844, 390],
  ].map(([w, h]) => championView(w, h));

  it("o flash deixa a tela toda branca, e a foto aparece depois", () => {
    for (const view of views) {
      renderChampion(T.flash + 0.01, view);
      expect(view.buf.every((v) => v === 1)).toBe(true);
      renderChampion(T.fim + 1, view);
      expect(view.buf.some((v) => v === 0)).toBe(true);
    }
  });
  it("nenhum instante gera tom inválido", () => {
    for (const view of views)
      for (let t = 0; t < T.fim + 1; t += 0.37) {
        renderChampion(t, view);
        expect(view.buf.every((v) => v >= 0 && v <= 1)).toBe(true);
      }
  });
  it("o rosto cabe inteiro na tela", () => {
    for (const view of views) {
      const { x, y, rx, ry } = faceBox(view);
      expect(x - rx).toBeGreaterThan(0);
      expect(x + rx).toBeLessThan(view.gw);
      expect(y - ry).toBeGreaterThan(0);
    }
  });
  it("o refrão da música cai junto com o flash", () => {
    const song = CAMPAIGN_MUSIC.campeao;
    const chorus = (CHAMPION_INTRO * 12 * 60) / song.bpm / 4;
    expect(Math.abs(chorus + 0.3 - T.flash)).toBeLessThan(0.05); // 0.3 s é a folga da troca de música
    expect(song.loop).toBe(CHAMPION_INTRO * 12); // a introdução só toca uma vez
  });
});

describe("tela de campeão", () => {
  beforeEach(() => showScreen("champ"));

  it("começa na cena e toca a música do campeão", () => {
    expect(el("champ").hidden).toBe(false);
    expect(el("champ").dataset.step).toBe("cena");
    expect(S.screen).toBe("champ");
    expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.campeao);
    showScreen("home");
    expect(chooseTrack()).not.toBe(CAMPAIGN_MUSIC.campeao);
  });
  it("anuncia o nome de quem jogou, sem deixar trocar", () => {
    S.heroName = "ANA";
    showScreen("champ");
    expect(el("congrats").textContent).toBe("THE WINNER IS... ANA");
    expect(el("champ").querySelector("input:not([type=file], [type=range])")).toBeNull();
    S.heroName = "";
    showScreen("champ");
    expect(el("name").textContent).toBe("VOCÊ");
  });
  it("sem foto, só oferece colocar o rosto", () => {
    expect(el("face-zoom").hidden && el("face-off").hidden).toBe(true);
    expect(el("face-pick").textContent).toBe("Colocar meu rosto");
  });
  it("o recorte do rosto nunca passa da borda da foto", () => {
    for (const [w, h] of [
      [640, 480],
      [300, 640],
      [50, 50],
    ])
      for (const x of [0, 0.5, 1])
        for (const z of [1, 2.5, 5]) {
          const c = cropFace(w, h, { x, y: x, z }, 26 / 33);
          expect(c.x).toBeGreaterThanOrEqual(0);
          expect(c.y).toBeGreaterThanOrEqual(0);
          expect(c.x + c.w).toBeLessThanOrEqual(w + 1e-9);
          expect(c.y + c.h).toBeLessThanOrEqual(h + 1e-9);
          expect(c.w / c.h).toBeCloseTo(26 / 33);
        }
  });
});
