import { describe, expect, it } from "vitest";
import { OPPONENTS } from "../src/config.js";
import { chooseTrack } from "../src/music.js";
import { CAMPAIGN_MUSIC } from "../src/music-campaign.js";
import { LENGTH, midi, steps } from "../src/music-score.js";
import { createSynth } from "../src/music-synth.js";
import { S } from "../src/state.js";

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

describe("música da campanha", () => {
  const songs = Object.entries(CAMPAIGN_MUSIC);

  it("cada oponente tem a sua, sem repetir", () => {
    const keys = OPPONENTS.map((o) => o.m);
    for (const key of keys) expect(CAMPAIGN_MUSIC[key]).toBeDefined();
    expect(new Set(keys).size).toBe(OPPONENTS.length);
  });

  it.each(songs)("%s fecha em compassos inteiros, sem passo inválido nem compasso vazio", (_, song) => {
    expect(song.steps.length % 16).toBe(0);
    for (let bar = 0; bar < song.steps.length; bar += 16)
      expect(song.steps.slice(bar, bar + 16).flat().length).toBeGreaterThan(4);
    for (const e of song.steps.flat()) if ("n" in e) expect(e.n).toBeGreaterThan(20);
  });

  it("todos os instrumentos usados existem", () => {
    const param = () => ({
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    });
    const node = () => ({
      connect: (to) => to,
      setPeriodicWave() {},
      start() {},
      stop() {},
      gain: param(),
      frequency: param(),
      detune: param(),
      pan: param(),
    });
    const ac = {
      sampleRate: 100,
      createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
      createPeriodicWave: () => ({}),
      createOscillator: node,
      createWaveShaper: node,
      createGain: node,
      createBiquadFilter: node,
      createBufferSource: node,
      createStereoPanner: node,
    };
    const synth = createSynth(ac, node());
    for (const [, song] of songs)
      for (const e of song.steps.flat()) expect(() => synth(e, 0, 0.1)).not.toThrow();
  });

  it("só toca a do oponente na campanha; no resto do jogo é o tema", () => {
    S.rival = "negao";
    S.mode = "camp";
    S.screen = "game";
    expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.negao);
    S.mode = "arcade";
    expect(chooseTrack().steps).toBe(steps);
    S.mode = "camp";
    S.screen = "home";
    expect(chooseTrack().steps).toBe(steps);
  });
});
