import { beforeEach, describe, expect, it } from "vitest";
import "../src/ui/controls.js";
import "../src/ui/names.js";
import { S } from "../src/state.js";
import { enterMode, showScreen } from "../src/ui/screens.js";
import { isChoice, textLength } from "../src/ui/skin.js";

const el = (id) => document.getElementById(id);
const press = (key) => dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));

describe("bola que marca a opção", () => {
  it("marca ações, e não os botões de liga e desliga", () => {
    const yes = ["#play", "#modes button", "#names .main", "#nm-x", "#o-host", "#g-play"];
    const no = ["#snd", "#music", "#menu", "#levels button", "#nm-p button", "#c-again", "#press"];
    for (const s of yes) expect([s, isChoice(document.querySelector(s))]).toEqual([s, true]);
    for (const s of no) expect([s, !!isChoice(document.querySelector(s))]).toEqual([s, false]);
  });
});

describe("setas no menu inicial", () => {
  const items = () => [...el("modes").children];
  beforeEach(() => {
    showScreen("home");
    el("home").dataset.step = "menu";
    items()[0].focus();
  });
  it("andam pelas opções e dão a volta", () => {
    press("ArrowDown");
    expect(document.activeElement).toBe(items()[1]);
    press("ArrowUp");
    press("ArrowUp");
    expect(document.activeElement).toBe(items()[3]);
  });
  it("não mexem no menu durante a partida nem com uma caixa aberta", () => {
    el("names").setAttribute("open", "");
    press("ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
    el("names").removeAttribute("open");
    enterMode("arcade");
    press("ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
  });
});

describe("placar", () => {
  it("nomes compridos diminuem a letra", async () => {
    S.duoNames = ["Bartolomeu Dias", ""];
    enterMode("pvp");
    await Promise.resolve(); // o MutationObserver avisa logo depois
    expect(el("n0").style.getPropertyValue("--n")).toBe(textLength("Bartolomeu Dias").toFixed(1));
    expect(textLength("WWWW")).toBeGreaterThan(textLength("IIII"));
  });
});
