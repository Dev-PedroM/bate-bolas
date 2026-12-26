import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAPS } from "../src/config.js";
import { chooseMap, currentMap, RANDOM, randomMap, validMap } from "../src/game/maps.js";
import { startMatch } from "../src/game/match.js";
import { receive } from "../src/online.js";
import { S } from "../src/state.js";
import { openMaps } from "../src/ui/maps.js";
import { SCENES } from "../src/ui/scenery.js";
import { enterMode } from "../src/ui/screens.js";
import { chooseScene } from "../src/ui/stadium.js";

const el = (id) => document.getElementById(id);
const card = (k) => document.querySelector(`[data-map="${k}"]`);
const names = Object.keys(MAPS);

beforeEach(() => {
  S.sound = false;
  S.net = null;
  chooseMap("arena");
});
afterEach(() => {
  el("maps").close();
  S.net = null;
  vi.useRealTimers();
});

describe("mapas", () => {
  it("todos os cenários estão na tela, mais o Aleatório", () => {
    expect([...names].sort()).toEqual(Object.keys(SCENES).sort());
    expect([...el("mp-list").children].map((c) => c.dataset.map)).toEqual([...names, RANDOM]);
  });
  it("o sorteio passa por todos e respeita a exceção", () => {
    const out = new Set(Array.from({ length: 600 }, () => randomMap()));
    expect(out.size).toBe(names.length);
    for (let i = 0; i < 200; i++) expect(randomMap("arena")).not.toBe("arena");
  });
  it("um mapa desconhecido vira a arena", () => {
    for (const k of ["x", "toString", null, 3, undefined]) expect(validMap(k)).toBe("arena");
  });
  it("o DUELO usa o mapa escolhido; treino e campanha, não", () => {
    chooseMap("balaruffas");
    enterMode("pvp");
    expect(chooseScene()).toBe("balaruffas");
    expect(el("mapsw").hidden).toBe(false);
    enterMode("arcade");
    expect(chooseScene()).toBe("treino");
    expect(el("mapsw").hidden).toBe(true);
  });
  it("no Aleatório, a primeira partida usa o sorteado e cada revanche muda", () => {
    enterMode("pvp");
    chooseMap(RANDOM, "praieiro");
    startMatch();
    expect(S.map).toBe("praieiro");
    for (let i = 0; i < 20; i++) {
      const before = S.map;
      startMatch();
      expect(S.map).not.toBe(before);
    }
  });
  it("um mapa fixo continua na revanche", () => {
    enterMode("pvp");
    chooseMap("joselio");
    startMatch();
    startMatch();
    expect(S.map).toBe("joselio");
  });
  it("o convidado segue o mapa de quem criou, sem mudar a própria escolha", () => {
    S.net = { my: 1, conn: { open: false }, names: ["A", "B"], y: 0 };
    enterMode("pvp");
    expect(el("mapsw").hidden).toBe(true);
    receive({ t: "map", map: "negao" });
    expect(chooseScene()).toBe("negao");
    receive({ t: "start", lv: "medio", map: "ralezito" });
    expect(chooseScene()).toBe("ralezito");
    receive({ t: "map", map: "<b>" });
    expect(currentMap()).toBe("arena");
    expect(S.mapPick).toBe("arena");
  });
});

describe("tela de escolha", () => {
  it("Voltar não muda nada", () => {
    const then = vi.fn();
    openMaps("Jogar", then);
    card("negao").click();
    el("mp-x").click();
    expect(S.map).toBe("arena");
    expect(then).not.toHaveBeenCalled();
  });
  it("o sorteio para no mapa que vale, uma vez só", () => {
    vi.useFakeTimers();
    const then = vi.fn();
    openMaps("Jogar", then);
    card(RANDOM).click();
    el("mp-ok").click();
    card("negao").click(); // durante o sorteio, nada muda
    el("mp-ok").click();
    vi.advanceTimersByTime(6000);
    expect(then).toHaveBeenCalledTimes(1);
    expect(S.mapPick).toBe(RANDOM);
    expect(el("mp-say").textContent).toBe(`Saiu: ${MAPS[S.map]}`);
    expect(card(S.map).getAttribute("aria-pressed")).toBe("true");
    expect(el("maps").open).toBe(false);
  });
  it("sair no meio do sorteio cancela", () => {
    vi.useFakeTimers();
    const then = vi.fn();
    openMaps("Jogar", then);
    card(RANDOM).click();
    el("mp-ok").click();
    vi.advanceTimersByTime(100);
    el("mp-x").click();
    vi.advanceTimersByTime(6000);
    expect(then).not.toHaveBeenCalled();
    expect(S.mapPick).toBe("arena");
  });
});
