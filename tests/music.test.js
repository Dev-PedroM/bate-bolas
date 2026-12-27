import { describe, expect, it } from "vitest";
import { OPPONENTS } from "../src/config.js";
import { chooseTrack, loudness, startMusic, stepAfter, validVolume, VOLUME } from "../src/music.js";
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
    expect(song.steps.length % song.bar).toBe(0);
    for (let bar = 0; bar < song.steps.length; bar += song.bar)
      expect(song.steps.slice(bar, bar + song.bar).flat().length).toBeGreaterThan(4);
    for (const e of song.steps.flat()) if ("n" in e) expect(e.n).toBeGreaterThan(20);
  });

  it("só a da queda do JOSÉLIO toca uma vez; as outras repetem", () => {
    for (const [key, song] of songs) {
      const { length } = song.steps;
      expect(stepAfter(song, 0)).toBe(1);
      expect([key, stepAfter(song, length - 1)]).toEqual([key, key === "joselio-queda" ? length : song.loop]);
    }
  });
  it("todos os instrumentos usados existem", () => {
    const param = () => ({
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    });
    const made = new Set(); // nós ligados
    const node = () => {
      const n = {
        connect: (to) => to,
        disconnect: () => made.delete(n),
        setPeriodicWave() {},
        start() {},
        stop() {},
        gain: param(),
        frequency: param(),
        detune: param(),
        pan: param(),
      };
      made.add(n);
      return n;
    };
    const ac = {
      sampleRate: 100,
      createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
      createPeriodicWave: () => ({}),
      createOscillator: node,
      createWaveShaper: node,
      createGain: node,
      createBiquadFilter: node,
      createBufferSource: node,
      createStereoPanner: () => ({ pan: param(), connect() {} }), // dividido pelas notas: continua ligado
    };
    const synth = createSynth(ac, node());
    for (const [, song] of songs)
      for (const e of song.steps.flat()) {
        made.clear();
        expect(() => synth(e, 0, 0.1)).not.toThrow();
        // quando a nota acaba, nada dela pode continuar ligado: o som chiava e parava no celular
        for (const n of [...made]) n.onended?.();
        expect([e.v, made.size]).toEqual([e.v, 0]);
      }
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

describe("volume da música", () => {
  const el = (id) => document.getElementById(id);
  const move = (id, v) => {
    el(id).value = v;
    el(id).oninput();
  };
  it("as barras da tela inicial e da partida andam juntas e guardam a escolha", () => {
    startMusic();
    expect(el("vol").value).toBe("100");
    move("vol-home", 40);
    expect([el("vol").value, el("vol-v").textContent]).toEqual(["40", "40%"]);
    move("vol", 70);
    expect([el("vol-home").value, el("vol-home-v").textContent]).toEqual(["70", "70%"]);
    expect(localStorage.getItem("bb-volume")).toBe("70");
  });
  it("mexer na barra com a música desligada liga a música", () => {
    S.sound = true;
    S.music = false;
    move("vol", 0);
    expect(S.music).toBe(false);
    move("vol", 50);
    expect(S.music).toBe(true);
  });
  it("vai do silêncio ao volume cheio, e ignora valores inválidos salvos", () => {
    expect([loudness(0), loudness(100)]).toEqual([0, VOLUME]);
    expect(loudness(50)).toBeLessThan(VOLUME / 2);
    expect(["x", undefined, -3, 400].map(validVolume)).toEqual([100, 100, 0, 100]);
  });
});
