import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACTS,
  CURVE_MAX_SLOPE,
  DECOY_GAP,
  EXTREME_MAX,
  GOLDEN_CHANCE,
  H,
  KITE,
  SWORDS,
  WAVE,
  LEVELS,
  OPPONENTS,
  PADDLE_W,
  PADDLE_X,
  PASSIVE,
  PAYBACK,
  POWER_TIME,
  TURBO,
  W,
} from "../src/config.js";
import { aiThink, predictLanding } from "../src/game/ai.js";
import { ballPath, hit, scorePoint, serve, step, VICTORY_TIME } from "../src/game/engine.js";
import {
  T as CUT,
  comeBack,
  jumpToAct,
  TAUNT_EVERY,
  TAUNTS,
  typingTime,
  weakSpeed,
} from "../src/game/acts.js";
import { hasSeen, markMet, markSeen } from "../src/game/seen.js";
import { startMatch, togglePause } from "../src/game/match.js";
import { bombAt, LINE_X } from "../src/game/passives.js";
import { paybackSpeed } from "../src/game/payback.js";
import { collectOrb, gainPermanent, spawnOrb } from "../src/game/powers.js";
import {
  barHeight,
  crackStage,
  isDark,
  isHidden,
  powerKinds,
  powerPool,
  windDir,
  windPush,
} from "../src/game/rules.js";
import { beatLast, clearPowers, givePower, skipOpponent, tickPanel } from "../src/dev/panel.js";
import { chooseTrack, startMusic } from "../src/music.js";
import "../src/ui/controls.js";
import { CAMPAIGN_MUSIC } from "../src/music-campaign.js";
import { steps } from "../src/music-score.js";
import { connectionLost, receive } from "../src/online.js";
import { S } from "../src/state.js";
import { openGuide } from "../src/ui/guide.js";
import { openNamesDialog } from "../src/ui/names.js";
import { T as CHAMPION } from "../src/ui/champion-scene.js";
import { cascade, T as FINALE } from "../src/ui/finale.js";
import { chooseLevel, enterMode, showScreen } from "../src/ui/screens.js";

const play = (mode, level) => {
  enterMode(mode);
  if (level) chooseLevel(level);
  startMatch();
};
beforeEach(() => {
  localStorage.clear();
  Object.assign(S, { stage: 0, sound: false, noPowers: false, bySets: false });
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
  it("o Ponto x2 saiu do extremo, e o Ponto mortal ficou", () => {
    for (const mode of ["arcade", "pvp"]) {
      play(mode, "extremo");
      expect(powerKinds()).not.toContain("dobro");
      expect(powerKinds()).toContain("mortal");
      for (const k of ["apagao", "ventania", "rachada"]) expect(powerKinds()).not.toContain(k);
    }
    play("arcade", "medio");
    expect(powerKinds()).toContain("dobro");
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

const DT = 1 / 240;
const LEFT = PADDLE_X + PADDLE_W + 7; // x da bola encostada na barra da esquerda
const give = (k, w) => (S.power = { k, t: POWER_TIME, spin: 0, w });
// Rebatida da barra i com a bola já em jogo; off é a distância do centro da barra
const strike = (i, off = 0) => {
  S.countdown = S.delay = 0;
  S.orb = null;
  S.orbTimer = 1e9;
  S.ball.x = i ? W - LEFT : LEFT;
  S.ball.y = (i ? S.rightY : S.leftY) + off;
  hit(i);
};
// Joga até o fim com o poder sempre ativo; no PvP as duas barras seguem a bola com um erro sorteado
const simulate = (k) => {
  let rally = -1;
  for (let i = 0; i < 240 * 600 && S.phase === "play"; i++) {
    if (S.rally !== rally) {
      rally = S.rally;
      S.off = (Math.random() - 0.5) * 160;
      give(k, rally % 2);
    }
    S.power.t = POWER_TIME;
    S.target = [S.ball.y + S.off, S.ball.y + S.off];
    step(DT);
  }
  delete S.off;
};

describe("bola curva", () => {
  it("aparece no médio e não no extremo", () => {
    play("arcade", "medio");
    expect(powerPool()).toContain("curva");
    play("arcade", "extremo");
    expect(powerPool()).not.toContain("curva");
    play("pvp", "extremo");
    expect(powerPool()).not.toContain("curva");
  });
  it("puxa contra o sentido vertical e só para quem pegou", () => {
    play("pvp", "medio");
    give("curva", 0);
    strike(0, 20);
    expect(S.ball.vy).toBeGreaterThan(0);
    expect(S.ball.c).toBeLessThan(0);
    strike(0, -20);
    expect(S.ball.c).toBeGreaterThan(0);
    strike(0, 0);
    expect(S.ball.c).not.toBe(0);
    strike(1, 20);
    expect(S.ball.c).toBe(0);
    strike(0, 20);
    serve(1);
    expect(S.ball.c).toBe(0);
  });
  it("a trajetória deixa de ser reta e a Previsão acerta a chegada", () => {
    for (const off of [-50, -20, 0, 20, 50]) {
      play("pvp", "medio");
      give("curva", 0);
      strike(0, off);
      const { vx, vy } = S.ball,
        path = ballPath(),
        end = path[path.length - 1];
      while (S.ball.x < W - LEFT - vx * DT) {
        step(DT);
        expect(Math.abs(S.ball.vy / vx)).toBeLessThanOrEqual(CURVE_MAX_SLOPE + 1e-9);
      }
      expect(S.ball.vx).toBe(vx);
      expect(end[0]).toBeCloseTo(W - LEFT);
      expect(Math.abs(end[1] - S.ball.y)).toBeLessThan(6);
      // Maior distância entre a curva e a linha reta que sairia da mesma rebatida
      const bend = path.map(([x, y]) => Math.abs(y - predictLanding(H / 2 + off, vy, (x - LEFT) / vx).y));
      // Nas pontas da barra a bola quica cedo e a curva quase se anula: aí só a chegada importa
      if (Math.abs(off) <= 20) expect(Math.max(...bend)).toBeGreaterThan(50);
    }
  });
  it("sem o poder, a bola anda como antes", () => {
    play("pvp", "medio");
    strike(0, 45);
    let { x, y, vx, vy } = S.ball;
    while (S.ball.x < W - 100) {
      step(DT);
      x += vx * DT;
      y += vy * DT;
      if (y < 7) {
        y = 14 - y;
        vy = Math.abs(vy);
      }
      if (y > H - 7) {
        y = 2 * (H - 7) - y;
        vy = -Math.abs(vy);
      }
      expect(S.ball).toMatchObject({ x, y, vx, vy });
    }
  });
  it("uma partida simulada chega ao fim", () => {
    play("arcade", "medio");
    simulate("curva");
    expect(S.phase).toBe("end");
  });
});

describe("isca", () => {
  it("só existe entre duas pessoas, em todas as dificuldades", () => {
    for (const level of Object.keys(LEVELS)) {
      play("pvp", level);
      expect(powerPool()).toContain("isca");
      play("arcade", level);
      expect(powerPool()).not.toContain("isca");
    }
  });
  it("sai com a mesma vx e outro ângulo, e some antes da barra sem pontuar nem pegar poder", () => {
    for (const i of [0, 1])
      for (const off of [-50, -20, 0, 20, 50]) {
        play("pvp", "medio");
        give("isca", i);
        strike(i, off);
        expect(S.decoy.vx).toBe(S.ball.vx);
        expect(Math.abs(S.decoy.vy - S.ball.vy)).toBeGreaterThan(Math.abs(S.ball.vx) * 0.9);
        // A bolinha de poder acompanha a isca, e a bola de verdade fica longe das duas
        const count = [...S.powerCount];
        let last;
        while (S.decoy) {
          last = S.decoy.x;
          S.orb = { x: S.decoy.x, y: S.decoy.y, k: "forca", life: 9 };
          if (Math.hypot(S.ball.x - S.orb.x, S.ball.y - S.orb.y) < 60) S.orb = null;
          step(DT);
        }
        const gap = (i ? last : W - last) - PADDLE_X - PADDLE_W;
        expect(Math.abs(gap - DECOY_GAP)).toBeLessThan(10);
        expect(S.powerCount).toEqual(count);
        expect(S.score).toEqual([0, 0]);
      }
  });
  it("é apagada na rebatida seguinte, no saque e no fim", () => {
    play("pvp", "medio");
    give("isca", 0);
    strike(0, 20);
    expect(S.decoy).toBeTruthy();
    strike(1, 20);
    expect(S.decoy).toBeNull();
    strike(0, 20);
    serve(1);
    expect(S.decoy).toBeNull();
    strike(0, 20);
    S.score = [6, 0];
    scorePoint(0);
    expect(S.phase).toBe("end");
    expect(S.decoy).toBeNull();
  });
  it("uma partida simulada chega ao fim", () => {
    for (const level of ["medio", "extremo"]) {
      play("pvp", level);
      if (level === "extremo") gainPermanent("isca", 0);
      simulate("isca");
      expect(S.phase).toBe("end");
    }
  });
});

describe("online", () => {
  let sent;
  const connect = (my) => {
    S.net = null;
    play("pvp", "medio");
    sent = [];
    // Passa por JSON, como na conexão de verdade
    const conn = { open: true, send: (m) => sent.push(JSON.parse(JSON.stringify(m))), close() {} };
    S.ballId = 0;
    S.net = { my, conn, names: ["A", "B"], noPow: false, y: H / 2, seen: 0, ping: null, tp: 0, ts: 0, th: 0 };
  };
  const lastBall = () => sent.filter((m) => m.t === "ball").pop();
  afterEach(() => (S.net = null));

  it("a curva e a isca de quem rebateu chegam iguais ao outro aparelho", () => {
    for (const k of ["curva", "isca"]) {
      connect(1);
      give(k, 1);
      strike(1, 20);
      const m = lastBall(),
        ball = { ...S.ball },
        decoy = S.decoy && { ...S.decoy, trail: [] };
      connect(0);
      receive(m);
      expect(S.ball).toEqual(ball);
      expect(S.decoy).toEqual(decoy);
      expect(k === "curva" ? S.ball.c : S.decoy).toBeTruthy();
    }
  });
  it("valores inválidos não entram no jogo", () => {
    connect(1);
    receive({ t: "ball", n: 1, b: { c: "x" }, dc: { x: null, y: 1e9, vx: "a", vy: 1e9 } });
    expect(S.ball.c).toBe(0);
    expect(S.decoy).toEqual({ x: W / 2, y: H - 7, vx: 0, vy: 4000, trail: [] });
  });
  it("a isca continua andando enquanto a bola espera na barra do outro", () => {
    connect(0);
    give("isca", 0);
    strike(0, 20);
    S.ball.x = W - LEFT;
    const x = S.decoy.x;
    step(DT);
    expect(S.ball.x).toBe(W - LEFT);
    expect(S.decoy.x).toBeGreaterThan(x);
  });
  it("a isca some no fim da partida e se a conexão cair", () => {
    connect(1);
    give("isca", 1);
    strike(1, 20);
    receive({ t: "end", w: 0, x: "7 a 0", sc: [7, 0] });
    expect(S.decoy).toBeNull();
    connect(1);
    give("isca", 1);
    strike(1, 20);
    connectionLost();
    expect(S.decoy).toBeNull();
  });
});

describe("painel de testes", () => {
  const panel = document.getElementById("dev");
  const press = (sel) => panel.querySelector(sel).click();
  const f2 = () => dispatchEvent(new KeyboardEvent("keydown", { key: "F2", cancelable: true }));
  afterEach(() => {
    S.net = null;
    S.dev = { side: 0, keep: false, noScore: false, song: "" };
    if (!panel.hidden) f2();
  });

  it("F2 abre, e a lista segue os poderes do modo", () => {
    for (const [mode, level] of [
      ["arcade", "medio"],
      ["pvp", "medio"],
      ["pvp", "extremo"],
    ]) {
      play(mode, level);
      f2();
      const kinds = [...panel.querySelectorAll("[data-k]")].map((b) => b.dataset.k);
      expect(kinds).toEqual([...powerKinds(), "golden"]);
      f2();
      expect(panel.hidden).toBe(true);
    }
  });
  it("ativa na hora para o lado escolhido e limpa", () => {
    play("pvp", "medio");
    f2();
    press('[data-side="1"]');
    press('[data-k="isca"]');
    expect(S.power).toMatchObject({ k: "isca", w: 1, spin: 0, t: POWER_TIME });
    press("[data-clear]");
    expect(S.power).toBeNull();
    press('[data-k="golden"]');
    expect(S.golden).toBe(true);
    press("[data-clear]");
    expect(S.golden).toBe(false);
  });
  it("no extremo vira permanente, e o turbo não se acumula", () => {
    play("pvp", "extremo");
    const { vx } = S.ball;
    givePower("turbo", 0);
    givePower("turbo", 1);
    expect(S.power).toBeNull();
    expect(S.ball.vx).toBeCloseTo(vx * TURBO);
    clearPowers();
    expect(S.permanent).toEqual({});
    expect(S.ball.vx).toBeCloseTo(vx);
  });
  it("poder não acaba só enquanto a opção está ligada", () => {
    play("pvp", "medio");
    S.countdown = 0;
    givePower("barra", 0);
    S.dev.keep = S.dev.noScore = true;
    for (let i = 0; i < 240 * 10; i++) {
      step(DT);
      tickPanel();
    }
    expect(S.power.k).toBe("barra");
    S.dev.keep = false;
    for (let i = 0; i < 240 * 8; i++) {
      step(DT);
      tickPanel();
    }
    expect(S.power?.k).not.toBe("barra");
  });
  it("sem pontos: saca de novo e o placar não muda", () => {
    play("arcade", "medio");
    S.score = [6, 6];
    S.dev.noScore = true;
    scorePoint(0);
    expect(S.phase).toBe("play");
    expect(S.score).toEqual([6, 6]);
    expect(S.ball.x).toBe(W / 2);
    S.dev.noScore = false;
    scorePoint(0);
    expect(S.phase).toBe("end");
  });
  it("toca a música escolhida em qualquer tela, e Automática devolve a escolha ao jogo", () => {
    startMusic();
    play("camp", "medio");
    S.rival = "negao";
    f2();
    const songs = [...panel.querySelectorAll("[data-song]")].map((b) => b.dataset.song);
    expect(songs).toEqual(["", "tema", ...Object.keys(CAMPAIGN_MUSIC)]);
    S.sound = S.music = false;
    press('[data-song="joselio"]');
    expect(S.sound && S.music).toBe(true);
    expect(panel.querySelector('[data-song="joselio"]').getAttribute("aria-pressed")).toBe("true");
    expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.joselio);
    S.screen = "home";
    expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.joselio);
    S.screen = "game";
    press('[data-song="tema"]');
    expect(chooseTrack().steps).toBe(steps);
    press('[data-song=""]');
    expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.negao);
  });
  it("não faz nada para quem entrou na sala nem fora da partida", () => {
    play("pvp", "medio");
    S.net = { my: 1, conn: { open: false }, names: ["A", "B"] };
    givePower("barra", 1);
    expect(S.power).toBeNull();
    S.net = null;
    S.phase = "end";
    givePower("golden", 0);
    expect(S.golden).toBe(false);
  });
});

describe("campanha", () => {
  it("do RALÉZITO ao KAISER, a barra do oponente é do tamanho da do jogador", () => {
    OPPONENTS.slice(0, 4).forEach((o, i) => {
      S.stage = i;
      play("camp");
      expect([o.n, barHeight(1)]).toEqual([o.n, barHeight(0)]);
    });
  });
  it("vencer avança e perder volta ao início", () => {
    play("camp");
    markSeen("ralezito");
    S.score = [6, 0];
    scorePoint(0);
    expect(S.stage).toBe(1);
    S.playAction();
    startMatch();
    S.score = [0, 6];
    scorePoint(1);
    expect(S.stage).toBe(0);
  });
  it("RALÉZITO: a luta fica mais rápida para quem já jogou contra ele até o fim", () => {
    const speed = () => {
      serve(1);
      return Math.round(Math.hypot(S.ball.vx, S.ball.vy));
    };
    play("camp");
    expect(speed()).toBe(LEVELS.medio.ball);
    showScreen("home"); // sair no meio ainda não conta
    play("camp");
    expect(speed()).toBe(LEVELS.medio.ball);
    S.score = [0, 6];
    scorePoint(1);
    play("camp");
    expect([speed(), barHeight(1)]).toEqual([OPPONENTS[0].again.ball, barHeight(0)]);
    expect(S.cfg).toMatchObject(OPPONENTS[0].again);
    // continua entre o Médio e o Difícil em tudo
    for (const [k, v] of Object.entries(OPPONENTS[0].again)) {
      const [low, high] = [LEVELS.medio[k], LEVELS.dificil[k]].sort((a, b) => a - b);
      expect([k, v > low && v < high]).toEqual([k, true]);
    }
    // o Médio do TREINO e os outros oponentes não mudam
    play("arcade", "medio");
    expect(speed()).toBe(LEVELS.medio.ball);
    markMet(OPPONENTS[1].m);
    S.stage = 1;
    play("camp");
    expect(speed()).toBe(LEVELS.dificil.ball);
  });
  it("sair pelo Menu no meio da partida volta no mesmo oponente", () => {
    OPPONENTS.forEach((o, i) => {
      S.stage = i;
      localStorage.setItem("bb-camp2", i);
      play("camp");
      S.score = [2, 5];
      document.getElementById("menu").click(); // o primeiro clique só avisa
      expect([S.screen, S.phase]).toEqual(["game", "pause"]);
      document.getElementById("menu").click();
      expect([S.screen, S.stage, localStorage.getItem("bb-camp2")]).toEqual(["home", i, String(i)]);
      if (i) expect(document.getElementById("campsub").textContent).toContain(`oponente ${i + 1} de 5`);
      enterMode("camp");
      expect(S).toMatchObject({ rival: o.m, phase: "menu", score: [0, 0] });
    });
  });
  it("na primeira vitória sobre um oponente, a cena passa inteira; depois, dá para pular", () => {
    vi.useFakeTimers();
    const button = document.getElementById("play");
    const win = () => {
      S.stage = 1;
      play("camp");
      S.score = [6, 0];
      scorePoint(0);
    };
    win();
    S.playAction(); // o espaço também não pula
    expect([S.phase, button.disabled, document.getElementById("rules").disabled]).toEqual([
      "end",
      true,
      true,
    ]);
    // sair no meio não conta como vista, e o que está na tela depois não muda
    enterMode("arcade");
    expect(button.disabled).toBe(false);
    vi.advanceTimersByTime(VICTORY_TIME * 1000);
    expect([S.mode, S.phase, hasSeen("balaruffas")]).toEqual(["arcade", "menu", false]);
    win();
    vi.advanceTimersByTime(VICTORY_TIME * 1000);
    expect([button.disabled, hasSeen("balaruffas")]).toEqual([false, true]);
    button.click();
    expect(S).toMatchObject({ phase: "menu", rival: OPPONENTS[2].m });
    win();
    expect(button.disabled).toBe(false);
    vi.useRealTimers();
  });
  it("botão direito: o menu do navegador não abre na partida", () => {
    const blocked = () =>
      !document.body.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    play("camp");
    expect(blocked()).toBe(true);
    showScreen("home");
    expect(blocked()).toBe(false);
  });
  it("Recomeçar campanha só pergunta antes contra o JOSÉLIO", () => {
    const click = (id) => document.getElementById(id).click();
    S.stage = 2;
    enterMode("camp");
    click("reset");
    expect(S.stage).toBe(0);
    S.stage = 4;
    enterMode("camp");
    click("reset");
    expect([S.stage, document.getElementById("sure").open]).toEqual([4, true]);
    click("sure-no");
    expect([S.stage, document.getElementById("sure").open]).toEqual([4, false]);
    click("reset");
    click("sure-yes");
    expect([S.stage, S.rival, document.getElementById("sure").open]).toEqual([0, OPPONENTS[0].m, false]);
  });
  describe("luta em fases do último oponente", () => {
    const pips = () => document.querySelectorAll("#s0 i").length * !document.getElementById("s0").hidden;
    afterEach(() => vi.restoreAllMocks());
    const later = (s) => {
      const at = performance.now() + s * 1000;
      vi.spyOn(performance, "now").mockReturnValue(at);
    };
    const run = (seconds) => {
      for (let i = 0; i < seconds * 60; i++) step(1 / 60);
    };
    const winSet = () => {
      S.score[0] = 6;
      scorePoint(0);
    };
    beforeEach(() => {
      S.stage = OPPONENTS.length - 1;
      play("camp");
    });
    it("começa com barras iguais e sem avisar que há mais sets", () => {
      expect([S.act, barHeight(0), barHeight(1), pips()]).toEqual([1, 112, 112, 0]);
      expect(chooseTrack()).toBe(CAMPAIGN_MUSIC["joselio-sombra"]);
      S.stage = 0;
      play("camp");
      expect(S.act).toBe(0);
    });
    it("ao tentar novamente, a vitória falsa se repete e os sets continuam escondidos", () => {
      winSet();
      comeBack();
      run(CUT.volta.fim + 0.1);
      expect([S.act, pips()]).toEqual([2, 3]);
      S.lost = { name: "JOSÉLIO", boss: true };
      localStorage.setItem("bb-retries", "1"); // da segunda vez, ele não fala nada
      document.getElementById("l-again").click();
      expect([S.act, S.cut.kind, pips()]).toEqual([1, "renasce", 0]);
      run(CUT.renasce.fim + 0.1);
      winSet();
      expect([S.fake, S.cut]).toEqual([true, null]);
    });
    it("na primeira vez, vencer a primeira parece o fim, até o flash da foto", async () => {
      const progress = localStorage.getItem("bb-camp2");
      winSet();
      expect(S).toMatchObject({ screen: "game", phase: "end", blown: true, fake: true, stage: 4, act: 1 });
      later(FINALE.fim + 0.1);
      await vi.waitFor(() => expect(S.screen).toBe("champ"));
      expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.campeao);
      expect(localStorage.getItem("bb-camp2")).toBe(progress); // nada de progresso
      later(CHAMPION.flash + 0.1);
      await vi.waitFor(() => expect(S.screen).toBe("game"));
      expect(S).toMatchObject({ phase: "play", fake: false, blown: false, act: 1, stage: 4 });
      expect([S.cut.kind, document.documentElement.classList.contains("ext")]).toEqual(["volta", true]);
      expect(document.getElementById("champ").hidden).toBe(true);
      run(CUT.volta.fim + 0.1);
      expect([S.act, S.cut, pips(), S.sets]).toEqual([2, null, 3, [1, 0]]);
    });
    it("não tem Golden point, nem na quadra nem nas regras", () => {
      const list = () => {
        openGuide();
        document.getElementById("guide").close();
        return document.getElementById("g-b").textContent;
      };
      vi.spyOn(Math, "random").mockReturnValue(0); // sempre dentro da chance do Golden point
      for (const n of [1, 2]) {
        jumpToAct(n);
        spawnOrb();
        expect(S.orb.k).toBe("roleta");
      }
      expect(list()).not.toContain("Golden");
      // contra os outros, continua
      S.stage = 3;
      play("camp");
      spawnOrb();
      expect(S.orb.k).toBe("golden");
      expect(list()).toContain("Golden");
    });
    it("a vitória falsa só pode ser pulada por quem já passou por ela", async () => {
      const tap = () => document.getElementById("champ").dispatchEvent(new Event("pointerdown"));
      const toChampion = async () => {
        winSet();
        later(FINALE.fim + 0.1);
        await vi.waitFor(() => expect(S.screen).toBe("champ"));
      };
      await toChampion();
      tap();
      later(1);
      await new Promise((r) => setTimeout(r, 50));
      expect(S).toMatchObject({ screen: "champ", fake: true });
      later(CHAMPION.flash);
      await vi.waitFor(() => expect(S.screen).toBe("game"));
      play("camp");
      await toChampion();
      tap();
      later(1); // o toque leva para pouco antes do flash
      await vi.waitFor(() => expect(S.screen).toBe("game"));
    });
    it("sair pelo Menu durante a vitória falsa volta no JOSÉLIO, da primeira fase", async () => {
      localStorage.setItem("bb-camp2", 4);
      winSet();
      showScreen("home");
      expect([S.fake, S.stage, localStorage.getItem("bb-camp2")]).toEqual([false, 4, "4"]);
      await vi.waitFor(() => expect(document.getElementById("blast").hidden).toBe(true));
    });
    it("depois da vitória falsa, a barra cai pela metade e o raio mostra os sets", () => {
      winSet();
      comeBack();
      expect([S.phase, S.cut.kind, S.act]).toEqual(["play", "volta", 1]);
      run(CUT.volta.virada + 0.1);
      expect([S.act, barHeight(0), barHeight(1), S.score, S.sets]).toEqual([2, 56, 112, [0, 0], [1, 0]]);
      expect([pips(), document.querySelectorAll("#s0 .won").length]).toEqual([3, 1]);
      expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.joselio);
      run(CUT.volta.fim - CUT.volta.virada);
      expect([S.cut, S.countdown > 0]).toEqual([null, true]);
      // numa luta nova, os sets voltam a se esconder
      play("camp");
      expect([S.act, pips()]).toEqual([1, 0]);
    });
    it("tem poderes próprios, sem x2 nem mortal, e no máximo 3", () => {
      expect(powerKinds()).toEqual(["miragem", "some", "apagao", "ventania", "rachada"]);
      S.countdown = 0;
      for (let i = 0; i < EXTREME_MAX; i++) {
        S.orb = { x: 0, y: 0, k: "roleta", life: 1 };
        collectOrb(0);
        for (let n = 0; n < 480 && S.power; n++) {
          S.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, s: 0, by: null, f: false, c: 0 };
          step(1 / 240);
        }
      }
      expect(Object.keys(S.permanent)).toHaveLength(EXTREME_MAX);
      S.orbTimer = 0;
      S.delay = 0;
      step(1 / 240);
      expect(S.orb).toBeNull();
    });
    it("Apagão: um raio na hora e a cada 10 s, com 1,5 s de escuro depois de cada um", () => {
      S.countdown = 0;
      gainPermanent("apagao", 0);
      const strikes = new Set();
      let dark = 0;
      for (let i = 0; i < 240 * 25; i++) {
        S.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, s: 0, by: null, f: false, c: 0 };
        S.orbTimer = 9;
        const before = S.strikeAt;
        S.strikeAt = -i;
        step(1 / 240);
        if (S.strikeAt !== -i) strikes.add(Math.round(i / 240));
        else S.strikeAt = before;
        if (isDark()) dark++;
      }
      expect([...strikes]).toEqual([0, 10, 20]);
      expect(dark / 240).toBeCloseTo(4.5, 1);
      S.permanent.apagao.t = 1;
      expect(isDark()).toBe(true);
      togglePause(); // na pausa, dá para ver tudo
      expect(isDark()).toBe(false);
    });
    it("raio: a cada 15 s mira onde o jogador estava, e quem não sai fica 1 s parado", () => {
      const wait = (seconds) => {
        for (let i = 0; i < seconds * 60; i++) {
          S.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, s: 0, by: null, f: false, c: 0 };
          S.orbTimer = 9;
          step(1 / 60);
        }
      };
      S.countdown = 0;
      S.leftY = 200;
      wait(13.5);
      expect(S.zapY).toBeNull();
      wait(0.5);
      expect(S.zapY).toBe(200);
      wait(1.1);
      expect([S.zapY, S.stun > 0.8]).toEqual([null, true]);
      S.target[0] = 400; // tenta fugir, mas a barra não obedece
      wait(0.5);
      expect(S.leftY).toBe(200);
      wait(1);
      expect(S.leftY).toBeGreaterThan(300);
      S.target[0] = null;
      // na volta seguinte, sai da mira a tempo
      wait(12.4);
      expect(S.zapY).toBe(S.leftY);
      S.leftY = 100;
      wait(1.2);
      expect([S.zapY, S.stun]).toEqual([null, 0]);
    });
    it("Barra miragem: é só imagem, e dá para fugir do raio até o canto", () => {
      gainPermanent("miragem", 0);
      const wait = (seconds) => {
        for (let i = 0; i < seconds * 60; i++) {
          S.ball = { x: W - 100, y: H / 2, vx: 0, vy: 0, s: 0, by: null, f: false, c: 0 };
          S.orbTimer = 9;
          step(1 / 60);
        }
      };
      S.countdown = 0;
      S.target[0] = 120; // antes, a miragem parava em 168, longe da parede
      wait(14.1);
      expect([barHeight(0), S.leftY, S.zapY]).toEqual([336, 120, 120]);
      S.target[0] = 0;
      wait(0.1);
      expect(S.leftY).toBe(56); // a barra de verdade encosta na parede
      S.target[0] = 185; // sai da mira, mas a miragem ainda cobre o lugar do raio
      wait(1);
      expect([S.zapY, S.stun, S.zapped.y]).toEqual([null, 0, 120]);
    });
    it("raio: não cai na última fase", () => {
      jumpToAct(3);
      S.zapTime = 14.9;
      run(1);
      expect([S.zapY, S.stun]).toEqual([null, 0]);
    });
    it("Barra rachada: só sai na primeira fase, e volta numa luta nova", () => {
      winSet();
      comeBack();
      run(CUT.volta.fim + 0.1);
      expect(S.act).toBe(2);
      expect(powerPool()).toEqual(["miragem", "some", "apagao", "ventania"]);
      play("camp");
      expect(powerPool()).toContain("rachada");
    });
    it("Ventania: empurra só a bola que vem, igual em qualquer velocidade", () => {
      gainPermanent("ventania", 0);
      const wind = S.permanent.ventania;
      const cross = (vx, dir) => {
        S.delay = S.countdown = 0;
        S.orbTimer = 99;
        Object.assign(wind, { dir, t: 0 });
        S.ball = { x: vx < 0 ? 700 : 100, y: H / 2, vx, vy: 0, s: 600, by: null, f: false, c: 0 };
        while (vx < 0 ? S.ball.x > 100 : S.ball.x < 700) step(1 / 480);
        return S.ball.y - H / 2;
      };
      expect(cross(-600, 1)).toBeGreaterThan(60);
      expect(cross(-600, -1)).toBeCloseTo(-cross(-600, 1), 0);
      expect(Math.abs(cross(-1200, 1) - cross(-600, 1))).toBeLessThan(3);
      expect(cross(600, 1)).toBe(0);
      // 5 s para um lado, 5 s parado, 5 s para o outro, 5 s parado, e recomeça
      wind.dir = 1;
      const at = [0, 4.9, 5.1, 9.9, 10.1, 14.9, 15.1, 19.9, 20.1].map((t) => ((wind.t = t), windDir()));
      expect(at).toEqual([1, 1, 0, 0, -1, -1, 0, 0, 1]);
      wind.t = 6;
      S.ball.vx = -600;
      expect(windPush()).toBe(0);
    });
    it("Barra rachada: a bola passa pelo meio, mas bate nos dois pedaços", () => {
      const arrives = (offset) => {
        S.leftY = H / 2;
        S.delay = S.countdown = 0;
        const x = PADDLE_X + PADDLE_W + 8;
        S.ball = { x, y: H / 2 + offset, vx: -600, vy: 0, s: 600, by: 1, f: false, c: 0 };
        step(1 / 240);
        return S.ball.vx > 0;
      };
      expect(arrives(0)).toBe(true);
      gainPermanent("rachada", 0);
      const at = (t) => ((S.permanent.rachada.t = t), arrives(0));
      // 1 s de aviso, 4 s aberta e inteira até completar 10 s
      expect([0, 0.9, 1.1, 4.9, 5.1, 9.9, 10.5, 11.1, 14.9, 15.1].map(at)).toEqual([
        true,
        true,
        false,
        false,
        true,
        true,
        true,
        false,
        false,
        true,
      ]);
      S.permanent.rachada.t = 2;
      expect([arrives(-3), arrives(3)]).toEqual([false, false]);
      expect([arrives(-5), arrives(5)]).toEqual([true, true]);
    });
    it("perder em qualquer uma das duas primeiras explode a barra, e a campanha espera no JOSÉLIO", () => {
      for (const n of [1, 2]) {
        S.stage = OPPONENTS.length - 1;
        play("camp");
        jumpToAct(n);
        S.score = [6, 6];
        scorePoint(1);
        expect([S.phase, S.winner, S.stage]).toEqual(["end", 1, 4]);
        expect(S).toMatchObject({ blown: true, blownSide: 0, lost: { name: "JOSÉLIO", boss: true } });
        expect(localStorage.getItem("bb-camp2")).toBe("4");
      }
    });
    it("na última, a bola volta da parede, ninguém pega poderes e ele não pontua", async () => {
      jumpToAct(2);
      const before = S.thunderAt;
      winSet();
      run(CUT.queda.fim + 3);
      expect([S.act, chooseTrack()]).toEqual([3, CAMPAIGN_MUSIC["joselio-queda"]]);
      expect(S.thunderAt).toBe(before); // sem raio nesta passagem
      Object.assign(S, { countdown: 0, delay: 0, leftY: 400, target: [400, null] });
      Object.assign(S.ball, { x: 60, y: 100, vx: -400, vy: 0 });
      run(0.4);
      expect(S.ball.vx).toBeGreaterThan(0);
      // parado no canto, o jogador ainda assim vence
      for (let i = 0; i < 240 * 200 && S.phase === "play"; i++) step(1 / 240);
      expect([S.phase, S.winner, S.score, S.orb]).toEqual(["end", 0, [7, 0], null]);
      showScreen("home"); // encerra a explosão
      await vi.waitFor(() => expect(document.getElementById("blast").hidden).toBe(true));
    });
    it("com 6 pontos na última, ele diz a fala e o saque espera", () => {
      jumpToAct(3);
      S.score[0] = 4;
      scorePoint(0);
      expect(document.getElementById("live").textContent).not.toBe("Não...");
      scorePoint(0);
      expect([S.score[0], S.delay > 2]).toEqual([6, true]);
      expect(document.getElementById("live").textContent).toBe("Não...");
      jumpToAct(2);
      S.score[0] = 5;
      scorePoint(0);
      expect(S.delay).toBeLessThan(1); // só na última
    });
    it("a luta acaba até alguns segundos depois da música da queda", () => {
      const { steps: score, bpm } = CAMPAIGN_MUSIC["joselio-queda"];
      const song = (score.length * 15) / bpm;
      expect(CAMPAIGN_MUSIC["joselio-queda"].once).toBe(true);
      const { pace } = ACTS[2];
      const after = CUT.queda.fim - CUT.queda.virada + 2.4 + 7 * pace + CUT.golpe.fim - song;
      expect(after).toBeGreaterThan(0);
      expect(after).toBeLessThan(4);
      jumpToAct(3);
      const early = weakSpeed();
      S.actTime = pace * 1.5;
      expect(weakSpeed()).toBeLessThan(early / 4); // demorou: ele cansa
    });
  });

  describe("passivas dos quatro primeiros oponentes", () => {
    // parado em 250 e com os pontos necessários, o jogador rebate, e a passiva do oponente começa
    const begin = (stage, points = PASSIVE.from) => {
      S.stage = stage;
      play("camp");
      Object.assign(S, { countdown: 0, delay: 0, score: [points, 0], passiveTime: 99, orbTimer: 1e9 });
      Object.assign(S.ball, { x: LINE_X, y: 250, vx: -400, vy: 0 });
      S.target[0] = S.leftY = 250;
      hit(0);
    };
    const run = (seconds) => {
      for (let i = 0; i < seconds * 120; i++) step(1 / 120);
    };
    // a bola fica longe, para testar só o golpe
    const freeze = () => Object.assign(S.ball, { x: 400, y: 250, vx: 0.01, vy: 0 });

    it("só começam com PASSIVE.from pontos do jogador, e esperam PASSIVE.every segundos", () => {
      begin(1, PASSIVE.from - 1);
      expect(S.special).toBe(null);
      begin(1);
      expect([S.special.k, S.passiveTime]).toEqual(["espadas", 0]);
      begin(4);
      expect(S.special).toBe(null); // o JOSÉLIO tem o raio dele
    });
    it("RALÉZITO: quem fica na ponta da linha racha a barra até o próximo ponto", () => {
      for (const [y, hurt] of [
        [250, "rachada"],
        [120, null],
      ]) {
        begin(0);
        hit(1);
        expect(S.special.stage).toBe("voa");
        Object.assign(S.ball, { x: LINE_X, y: 250 });
        hit(0);
        freeze();
        S.target[0] = y;
        run(KITE.fuse + 0.1);
        expect([S.special, S.hurt]).toEqual([null, hurt]);
      }
      S.hurt = "rachada";
      expect(crackStage(0)).toBe(2);
      scorePoint(1);
      expect([S.hurt, crackStage(0)]).toEqual([null, -1]);
    });
    it("SRTA. BALARUFFAS: fora do vão, a barra fica lenta; dentro, nada acontece", () => {
      for (const safe of [true, false]) {
        begin(1);
        freeze();
        S.target[0] = safe ? S.special.y : S.special.y > 250 ? 60 : 440;
        run(SWORDS.warn + 0.2);
        expect(S.hurt).toBe(safe ? null : "lenta");
      }
      const from = S.leftY;
      S.target[0] = from > 250 ? 60 : 440;
      run(0.1);
      expect(Math.abs(S.leftY - from)).toBeCloseTo(SWORDS.speed * 0.1, 0);
      expect(S.blood.length).toBeGreaterThan(0);
    });
    it("CLASH: a faixa cobre 1/4 da altura onde o jogador está, e a barra que fica nela treme", () => {
      for (const leave of [true, false]) {
        begin(2);
        freeze();
        const { y, size } = S.special;
        expect([y, size]).toEqual([250, H / 4]);
        S.target[0] = leave ? 60 : 250;
        run(WAVE.warn + 0.3);
        expect(S.hurt).toBe(leave ? null : "trêmula");
      }
      const seen = [];
      for (let i = 0; i < 60; i++) {
        run(1 / 60);
        seen.push(S.leftY);
      }
      expect(Math.max(...seen) - 250).toBeGreaterThan(4);
      expect(Math.max(...seen.map((v) => Math.abs(v - 250)))).toBeLessThanOrEqual(WAVE.tremor);
      scorePoint(0);
      run(0.1);
      expect(S.leftY).toBe(250);
    });
    it("CLASH: com a onda ligada, a bola volta para fora da faixa, onde a barra cabe", () => {
      for (const at of [45, 180, 250, 330, 455])
        for (let k = 0; k < 20; k++) {
          begin(2);
          S.leftY = at;
          S.special = null;
          S.passiveTime = 99;
          hit(0);
          const { y, size } = S.special;
          Object.assign(S.ball, { x: 757, y: 100 + Math.random() * 300 });
          hit(1);
          const land = S.ball.y + (S.ball.vy * (757 - LINE_X)) / -S.ball.vx;
          expect(Math.abs(land - y)).toBeGreaterThan(size / 2 + 10);
          expect(land).toBeGreaterThan(0);
          expect(land).toBeLessThan(H);
        }
    });
    it("KAISER: a bomba tira um terço da barra, uma vez só, e a fila cobre a quadra inteira", () => {
      begin(3);
      freeze();
      const { spots } = S.special;
      expect(spots.length).toBeGreaterThanOrEqual(H / S.cfg.me);
      const whole = barHeight(0);
      run(bombAt(spots.length - 1) + 0.1);
      expect(S.hurt).toBe("menor");
      expect(barHeight(0)).toBeCloseTo((whole * 2) / 3);
      run(0.6);
      expect(S.special).toBe(null);
    });
    it("se o ponto sair durante o aviso, a vez não se perde", () => {
      begin(3);
      scorePoint(0);
      expect([S.special, S.passiveTime >= PASSIVE.every]).toEqual([null, true]);
    });
  });

  describe("passivas contra o JOSÉLIO, na última fase", () => {
    const run = (seconds) => {
      for (let i = 0; i < seconds * 120; i++) step(1 / 120);
    };
    // o jogador faz um ponto e fica com esse placar
    const point = (score, at = 250) => {
      S.stage = OPPONENTS.length - 1;
      play("camp");
      jumpToAct(3);
      Object.assign(S, { countdown: 0, rightY: at });
      S.score[0] = score - 1;
      scorePoint(0);
    };

    it("cada ponto traz a de um oponente, na ordem", () => {
      const seen = [1, 2, 3, 4, 5, 6].map((n) => (point(n), S.payback?.k ?? null));
      expect(seen).toEqual([null, "pipa", "espadas", "onda", "bombas", null]);
      jumpToAct(2);
      S.score[0] = 1;
      scorePoint(0);
      expect(S.payback).toBe(null); // só na última fase
    });
    it("acertam sempre, em qualquer lugar, antes de a bola sair, e se acumulam até o fim da fase", () => {
      const hurts = ["rachada", "lenta", "trêmula", "menor"];
      for (const at of [56, 130, 250, 390, 444]) {
        point(PAYBACK.from, at);
        const whole = S.cfg.pc;
        hurts.forEach((hurt, i) => {
          const before = hurts.slice(0, i);
          const wait = S.delay;
          expect(wait).toBeLessThan(2.4);
          run(wait - PAYBACK.rest - 0.05);
          expect(S.payback.hurts).toEqual(before);
          if (i < 2) expect(S.rightY).toBe(at); // ele não tem como sair; depois da onda, só treme
          run(0.1);
          expect([S.payback.hurts, S.delay > 0]).toEqual([[...before, hurt], true]);
          expect(crackStage(1)).toBe(2);
          expect(paybackSpeed()).toBe(i ? PAYBACK.slow : 1);
          expect(barHeight(1)).toBeCloseTo(i === 3 ? (whole * 2) / 3 : whole);
          expect(S.hurt).toBe(null); // o jogador não sofre nada
          S.rightY = at;
          S.payback.tremor = 0;
          scorePoint(0);
        });
        expect([S.score[0], S.payback.hurts]).toEqual([6, hurts]); // no "Não...", ele continua ferido
        scorePoint(0);
        expect([S.cut.kind, S.payback.hurts]).toEqual(["golpe", hurts]);
        play("camp");
        expect([S.payback, crackStage(1), barHeight(1)]).toEqual([null, -1, S.cfg.pc]);
      }
    });
    it("o último ponto não acaba a luta: quem explode a barra dele é o raio", async () => {
      point(7);
      expect([S.phase, S.score[0], S.cut.kind, S.blown]).toEqual(["play", 7, "golpe", false]);
      run(CUT.golpe.raio - 0.1);
      expect(document.getElementById("live").textContent).not.toMatch("raio");
      run(0.2);
      expect(document.getElementById("live").textContent).toMatch("O raio do JOSÉLIO");
      expect(S.phase).toBe("play");
      run(CUT.golpe.fim - CUT.golpe.raio);
      expect([S.phase, S.winner, S.cut, S.blown]).toEqual(["end", 0, null, true]);
      showScreen("home"); // encerra a explosão
      await vi.waitFor(() => expect(document.getElementById("blast").hidden).toBe(true));
    });
  });

  it("última fase: adiantado, o JOSÉLIO mira no próprio pedaço inteiro, e não no buraco nem na ponta", () => {
    S.stage = OPPONENTS.length - 1;
    play("camp");
    jumpToAct(3);
    for (let i = 0; i < 200; i++) {
      S.actTime = 0;
      S.leftY = Math.random() * H;
      Object.assign(S.ball, { x: W / 2, y: H / 2, vx: 420, vy: 0 });
      aiThink();
      const d = Math.abs(S.aiPlan - H / 2);
      expect(d).toBeGreaterThan(WAVE.tremor + 4);
      expect(d).toBeLessThan((S.cfg.pc * 2) / 3 / 2);
    }
  });

  describe("derrota na campanha", () => {
    afterEach(() => vi.restoreAllMocks());
    const later = (s) => {
      const at = performance.now() + s * 1000;
      vi.spyOn(performance, "now").mockReturnValue(at);
    };
    const lose = async (stage) => {
      S.stage = stage;
      play("camp");
      S.score = [2, 6];
      scorePoint(1);
      expect(S).toMatchObject({ phase: "end", winner: 1, blown: true, blownSide: 0 });
      expect(document.getElementById("msg").hidden).toBe(true); // sem a caixa antiga por cima
      later(FINALE.fim + 0.1);
      await vi.waitFor(() => expect(S.screen).toBe("lost"));
      expect(S.blown).toBe(false);
    };
    const click = (id) => document.getElementById(id).click();

    it("contra os quatro primeiros, a tela de derrota recomeça a campanha", async () => {
      await lose(2);
      expect([S.lost.name, S.stage, localStorage.getItem("bb-camp2")]).toEqual(["CLASH", 0, "0"]);
      expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.derrota);
      expect(document.getElementById("l-again").textContent).toBe("Reiniciar campanha");
      expect(document.getElementById("l-restart").hidden).toBe(true);
      click("l-again");
      expect(S).toMatchObject({ screen: "game", stage: 0, phase: "menu", rival: OPPONENTS[0].m });
    });
    it("contra o JOSÉLIO, tenta de novo da primeira fase, com a barra se refazendo", async () => {
      await lose(4);
      expect(chooseTrack()).toBe(CAMPAIGN_MUSIC.derrota);
      expect(document.getElementById("l-again").textContent).toBe("Tentar novamente");
      localStorage.setItem("bb-retries", "1"); // da segunda vez, ele não fala nada
      click("l-again");
      expect(S).toMatchObject({
        screen: "game",
        stage: 4,
        act: 1,
        phase: "play",
        score: [0, 0],
        countdown: 0,
      });
      expect(S.cut.kind).toBe("renasce");
      expect(document.documentElement.classList.contains("ext")).toBe(true);
      for (let i = 0; i < (CUT.renasce.fim + 0.1) * 60; i++) step(1 / 60);
      expect([S.cut, S.countdown > 0, S.act]).toEqual([null, true, 1]);
    });
    it("o JOSÉLIO diz DESISTA na primeira nova tentativa e, a cada 2, uma provocação que não se repete", async () => {
      const run = (seconds) => {
        for (let i = 0; i < seconds * 60; i++) step(1 / 60);
      };
      const { fim, fala, lida } = CUT.renasce;
      const spoke = [];
      await lose(4);
      for (let i = 1; i <= 1 + TAUNT_EVERY * TAUNTS.length; i++) {
        S.lost = { name: "JOSÉLIO", boss: true };
        click("l-again");
        const { line } = S.cut;
        run(fim + 0.1); // sem a fala, a cena acaba aqui
        expect(!!S.cut).toBe(!!line);
        if (!line) continue;
        spoke.push([i, line]);
        expect(document.getElementById("live").textContent).toBe(line);
        togglePause(); // pausar e continuar não corta a fala
        S.playAction();
        run(fala + typingTime(line) + lida - fim - 0.3); // a frase inteira fica na tela até o fim
        expect(S.cut?.kind).toBe("renasce");
        run(0.4);
        expect([S.cut, S.countdown > 0]).toEqual([null, true]);
      }
      expect(spoke[0]).toEqual([1, "DESISTA"]);
      expect(spoke.map(([i]) => i)).toEqual(spoke.map((_, k) => 1 + k * TAUNT_EVERY));
      const said = spoke.slice(1).map(([i, line]) => line.replace(`${i} vezes`, "{n} vezes"));
      expect(said.sort()).toEqual([...TAUNTS].sort());
    });
    it("contra o JOSÉLIO, Reiniciar campanha volta ao primeiro oponente", async () => {
      await lose(4);
      expect(document.getElementById("l-restart").hidden).toBe(false);
      click("l-restart");
      expect([S.screen, S.stage]).toEqual(["lost", 4]); // antes, pergunta
      click("sure-no");
      expect([S.screen, S.stage]).toEqual(["lost", 4]);
      click("l-restart");
      click("sure-yes");
      expect(S).toMatchObject({ screen: "game", stage: 0, act: 0, phase: "menu", rival: OPPONENTS[0].m });
      expect(localStorage.getItem("bb-camp2")).toBe("0");
    });
    it("o Menu da tela de derrota guarda o lugar no JOSÉLIO", async () => {
      await lose(4);
      click("l-home");
      expect([S.screen, S.stage]).toEqual(["home", 4]);
      expect(document.getElementById("campsub").textContent).toContain("oponente 5 de 5");
    });
  });

  describe("vitória sobre o último oponente", () => {
    const shown = (id) => !document.getElementById(id).hidden;
    const later = (s) => {
      const at = performance.now() + s * 1000;
      vi.spyOn(performance, "now").mockReturnValue(at);
    };
    const beat = () => {
      S.stage = OPPONENTS.length - 1;
      S.musicFrom = 5;
      document.getElementById("conf").hidden = true; // sobra dos testes anteriores
      play("camp");
      jumpToAct(3);
      S.score = [6, 0];
      scorePoint(0);
      for (let i = 0; i < (CUT.golpe.fim + 0.1) * 60 && S.phase === "play"; i++) step(1 / 60);
    };
    afterEach(() => vi.restoreAllMocks());

    it("a barra explode, sem confetes, e depois entra a tela de campeão", async () => {
      beat();
      expect(S).toMatchObject({ screen: "game", phase: "end", blown: true, stage: 0 });
      expect([shown("blast"), shown("conf"), shown("msg")]).toEqual([true, false, false]);
      S.playAction(); // o espaço não começa outra partida
      expect(S.phase).toBe("end");
      later(FINALE.fim + 0.1);
      await vi.waitFor(() => expect(S.screen).toBe("champ"));
      expect(S).toMatchObject({ blown: false, musicFrom: 5 });
      expect(shown("blast")).toBe(false);
    });
    it("sair pelo Menu no meio cancela a cena", async () => {
      beat();
      showScreen("home");
      await vi.waitFor(() => expect(shown("blast")).toBe(false));
      later(FINALE.fim + 0.1);
      await new Promise((r) => setTimeout(r, 50));
      expect(S).toMatchObject({ screen: "home", blown: false, musicFrom: 5 });
    });
    it("a cascata começa na barra e termina com a tela toda preta", () => {
      const at = (t) => Array.from({ length: 40 }, (_, x) => cascade(x, t, 40, 36));
      expect(Math.max(...at(FINALE.cascata))).toBe(0);
      const half = at((FINALE.cascata + FINALE.preto) / 2);
      expect(half[36]).toBeGreaterThan(half[0]);
      expect(Math.min(...at(FINALE.preto))).toBe(1);
      expect(FINALE.fim).toBeGreaterThan(FINALE.preto);
    });
    it("pular no painel avança um oponente por vez, até a explosão do último", () => {
      const saved = () => localStorage.getItem("bb-camp2");
      enterMode("arcade");
      skipOpponent(); // fora da campanha não faz nada
      expect(S).toMatchObject({ mode: "arcade", stage: 0 });
      play("camp");
      S.score = [2, 5];
      skipOpponent(); // no meio da partida
      expect(S).toMatchObject({ stage: 1, rival: OPPONENTS[1].m, phase: "menu", score: [0, 0] });
      expect(saved()).toBe("1");
      startMatch();
      S.score = [6, 0];
      scorePoint(0);
      skipOpponent(); // depois da vitória, só apresenta o próximo
      expect(S).toMatchObject({ stage: 2, rival: OPPONENTS[2].m });
      startMatch();
      skipOpponent();
      expect(S.stage).toBe(3);
      skipOpponent();
      expect(S).toMatchObject({ stage: 4, blown: false });
      skipOpponent();
      expect(S).toMatchObject({ stage: 0, blown: true, phase: "end" });
      skipOpponent(); // durante a explosão, nada muda
      expect(S).toMatchObject({ stage: 0, blown: true });
      expect(saved()).toBe("0");
      showScreen("home");
    });
    it("o botão do painel mostra a cena sem mexer no progresso", () => {
      S.stage = 2;
      beatLast();
      expect(S).toMatchObject({ blown: true, stage: 2 });
      expect(localStorage.getItem("bb-camp2")).toBe("2");
      showScreen("home");
    });
  });
});

describe("sets", () => {
  const el = (id) => document.getElementById(id);
  const winSet = (i) => {
    S.score[i] = 6;
    scorePoint(i);
  };
  const filled = () => ["s0", "s1"].map((id) => el(id).querySelectorAll(".won").length);
  afterEach(() => (S.net = null));

  it.each(["arcade", "pvp"])("%s: vence quem ganha 2 sets, e os quadrados acompanham", (mode) => {
    S.bySets = true;
    play(mode, "medio");
    expect(el("s0").hidden).toBe(false);
    winSet(0);
    expect(S).toMatchObject({ phase: "play", score: [0, 0], sets: [1, 0] });
    expect(S.countdown).toBeGreaterThan(0);
    winSet(1);
    expect(filled()).toEqual([1, 1]);
    expect(S.phase).toBe("play");
    winSet(1);
    expect(S).toMatchObject({ phase: "end", sets: [1, 2] });
    expect(filled()).toEqual([1, 2]);
    expect(el("sub").textContent).toContain("1 a 2 em sets");
    startMatch();
    expect(filled()).toEqual([0, 0]);
  });
  it("sem a opção, a partida continua acabando em 7 pontos", () => {
    play("arcade", "medio");
    winSet(0);
    expect(S.phase).toBe("end");
    expect(el("s0").hidden).toBe(true);
  });
  it("a campanha nunca tem sets", () => {
    S.bySets = true;
    play("camp");
    winSet(1);
    expect(S.phase).toBe("end");
    expect(el("s0").hidden && el("sets").hidden).toBe(true);
  });
  it("no treino, só a partida ganha conta como vitória", () => {
    S.bySets = true;
    S.records = {};
    play("arcade", "medio");
    winSet(0);
    expect(S.records.medio.w).toBe(0);
    winSet(0);
    expect(S.records.medio.w).toBe(1);
  });
  it("golden point e ponto mortal decidem o set, e os poderes zeram", () => {
    S.bySets = true;
    play("pvp", "extremo");
    S.golden = true;
    gainPermanent("turbo", 0);
    scorePoint(0);
    expect(S).toMatchObject({ phase: "play", sets: [1, 0], golden: false, permanent: {}, drawn: [] });
    expect(Math.hypot(S.ball.vx, S.ball.vy)).toBeCloseTo(LEVELS.extremo.ball);
    gainPermanent("mortal", 0);
    scorePoint(1);
    expect(S).toMatchObject({ phase: "play", sets: [1, 1] });
  });
  it("o botão do treino liga e recomeça, e na pausa fica travado", () => {
    play("arcade", "medio");
    togglePause();
    expect(el("sets").disabled).toBe(true);
    chooseLevel("medio");
    el("sets").click();
    expect(S.bySets).toBe(true);
    expect(el("sets").getAttribute("aria-pressed")).toBe("true");
    expect(el("s0").hidden).toBe(false);
  });
  it("duelo: escolhe sets e poderes antes, e Cancelar não muda nada", () => {
    const pick = (box, i) => el(box).children[i].click();
    openNamesDialog("pvp");
    pick("nm-s", 1);
    pick("nm-p", 1);
    el("nm-x").click();
    expect(S.bySets || S.noPowers).toBe(false);
    openNamesDialog("pvp");
    expect(el("nm-s").children[0].getAttribute("aria-pressed")).toBe("true");
    pick("nm-s", 1);
    pick("nm-p", 1);
    el("nm-f").requestSubmit();
    expect(el("maps").open).toBe(true); // falta o mapa
    el("mp-ok").click();
    expect(S.bySets && S.noPowers).toBe(true);
    expect(el("sets").hidden).toBe(true);
    expect(el("s0").hidden).toBe(false);
  });
  it("online: o convidado segue o set de quem criou, mesmo se já tiver pausado", () => {
    S.net = { my: 1, conn: { open: false }, names: ["A", "B"], y: H / 2 };
    enterMode("pvp");
    receive({ t: "start", lv: "medio", bySets: true });
    expect(el("s0").hidden).toBe(false);
    receive({ t: "set", sets: [1, 0] });
    expect(S).toMatchObject({ phase: "play", score: [0, 0], sets: [1, 0] });
    togglePause();
    receive({ t: "set", sets: [1, 1] });
    expect(S.phase).toBe("pause");
    expect([el("big").textContent, el("sub").textContent]).toEqual(["Pausado", ""]);
    expect(filled()).toEqual([1, 1]);
    receive({ t: "run" });
    receive({ t: "end", w: 1, x: "1 a 2 em sets", sc: [3, 7], sets: [1, 2] });
    expect(filled()).toEqual([1, 2]);
  });
});

describe("sair pelo Menu", () => {
  const el = (id) => document.getElementById(id);
  const sent = [];
  const connect = () => {
    sent.length = 0;
    const conn = { open: true, send: (m) => sent.push(m.t), close() {} };
    S.net = {
      my: 0,
      conn,
      names: ["A", "B"],
      noPow: false,
      y: H / 2,
      seen: 0,
      ping: null,
      tp: 0,
      ts: 0,
      th: 0,
    };
  };
  afterEach(() => {
    S.net = null;
    el("sure").close();
  });
  it("duelo: pausa e pergunta no meio da partida, e fora dela sai direto", () => {
    play("pvp", "medio");
    el("menu").click();
    expect([S.screen, S.phase, el("sure").open]).toEqual(["game", "pause", true]);
    el("sure-no").click();
    expect([S.screen, S.phase, el("sure").open]).toEqual(["game", "pause", false]);
    el("menu").click();
    el("sure-yes").click();
    expect([S.screen, el("sure").open]).toEqual(["home", false]);
    enterMode("pvp");
    el("menu").click();
    expect([S.screen, el("sure").open]).toEqual(["home", false]);
  });
  it("online: pergunta também antes da partida, e pausa para os dois no meio dela", () => {
    connect();
    enterMode("pvp");
    el("menu").click();
    expect([S.screen, el("sure").open]).toEqual(["game", true]);
    expect(el("sure-p").textContent).toContain("B");
    el("sure-no").click();
    startMatch();
    el("menu").click();
    expect([S.phase, sent.includes("pause")]).toEqual(["pause", true]);
    el("sure-yes").click();
    expect([S.screen, S.net]).toEqual(["home", null]);
  });
  it("online: se a conexão cair com a pergunta aberta, ela fecha", () => {
    connect();
    play("pvp", "medio");
    el("menu").click();
    connectionLost();
    expect([el("sure").open, el("big").textContent]).toEqual([false, "Conexão perdida"]);
    el("menu").click(); // sem sala, sai direto
    expect(S.screen).toBe("home");
  });
});
