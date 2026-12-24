import { S } from "./state.js";
import { beep } from "./audio.js";
import { BALL_R, GOAL, H, LEVELS, NET_VERSION, POWERS, W } from "./config.js";
import { scorePoint } from "./game/engine.js";
import { resetMatch, resumeMatch, runMatch, togglePause } from "./game/match.js";
import { playerName } from "./game/rules.js";
import { throwConfetti } from "./ui/confetti.js";
import { renderPing, showToast, updatePowerInfo } from "./ui/hud.js";
import { applyLevel, chooseLevel, enterMode, showMessage, showScreen } from "./ui/screens.js";
import { applyTheme } from "./ui/theme.js";
import { $, cleanName, safeNumber, save } from "./utils.js";
import { Peer } from "peerjs";

// ===== Modo ONLINE =====
// Letras que não se confundem entre si, nem na fonte do jogo
export const CODE_LETTERS = "ACDEFHJKLMNPRTUVWXY";

export const ROOM_PREFIX = "bate-bolas-";

export const peerOpts = { debug: 0 };

let peer = null;

let joinT = 0;

export const setLobbyStatus = (t) => ($("o-st").textContent = t);

export function send(m) {
  try {
    if (S.net?.conn.open) S.net.conn.send(m);
  } catch (e) {}
}

export function sendBall() {
  const { x, y, vx, vy } = S.decoy || {};
  send({ t: "ball", n: S.ballId, b: S.ball, d: S.delay, r: S.rally, dc: S.decoy && { x, y, vx, vy } });
}

export function openLobby(code) {
  $("o-a").hidden = false;
  $("o-b").hidden = true;
  $("o-name").value = S.heroName;
  $("o-in").value = code || "";
  setLobbyStatus("");
  $("online").showModal();
  $(code ? "o-in" : "o-name").focus();
}

export function destroyPeer() {
  clearTimeout(joinT);
  const p = peer;
  peer = null;
  try {
    p?.destroy();
  } catch (e) {}
}

export function leaveOnline() {
  const n = S.net;
  S.net = null;
  try {
    n?.conn.close();
  } catch (e) {}
  destroyPeer();
}

export function prepareConnection() {
  S.heroName = cleanName($("o-name").value);
  save("bb-name", S.heroName);
  destroyPeer();
  if (!window.RTCPeerConnection) {
    setLobbyStatus("Este navegador não permite jogar online. Tente pelo Chrome, Edge, Firefox ou Safari.");
    return false;
  }
  return true;
}

export function watchPeerErrors(p) {
  p.on("error", (e) => {
    if (p !== peer || S.net) return;
    destroyPeer();
    $("o-a").hidden = false;
    $("o-b").hidden = true;
    setLobbyStatus(
      e.type === "peer-unavailable"
        ? "Sala não encontrada. Confira o código e se o seu amigo ainda está com a sala aberta."
        : "Não consegui chegar ao servidor de salas. Confira a internet e tente de novo.",
    );
  });
}

export function hostRoom(tries = 0) {
  if (!prepareConnection()) return;
  const code = Array.from({ length: 5 }, () => CODE_LETTERS[(Math.random() * CODE_LETTERS.length) | 0]).join(
      "",
    ),
    p = (peer = new Peer(ROOM_PREFIX + code, peerOpts));
  setLobbyStatus("Criando a sala...");
  p.on("open", () => {
    if (p !== peer) return;
    $("o-a").hidden = true;
    $("o-b").hidden = false;
    $("o-code").textContent = code;
    $("o-copy").textContent = roomLink(code) ? "Copiar link" : "Copiar código";
    setLobbyStatus("Esperando o seu amigo entrar...");
  });
  p.on("connection", (c) => {
    if (S.net) {
      c.on("open", () => {
        c.send({ t: "full" });
        setTimeout(() => c.close(), 500);
      });
      return;
    }
    wireConnection(c, 0);
  });
  p.on("error", (e) => {
    if (e.type === "unavailable-id" && p === peer && tries < 3) hostRoom(tries + 1);
  });
  watchPeerErrors(p);
}

export function joinRoom() {
  const code = $("o-in")
    .value.toUpperCase()
    .replace(/[^A-Z]/g, "");
  if (code.length !== 5) {
    setLobbyStatus("O código tem 5 letras.");
    $("o-in").focus();
    return;
  }
  if (!prepareConnection()) return;
  const p = (peer = new Peer(peerOpts));
  setLobbyStatus("Entrando na sala...");
  p.on("open", () => {
    if (p === peer)
      wireConnection(p.connect(ROOM_PREFIX + code, { reliable: true, serialization: "json" }), 1);
  });
  joinT = setTimeout(() => {
    if (p === peer && !S.net) {
      destroyPeer();
      setLobbyStatus(
        "Não consegui ligar os dois aparelhos. A rede de um de vocês pode bloquear esse tipo de conexão: tente por outro Wi-Fi ou pelos dados do celular.",
      );
    }
  }, 20000);
  watchPeerErrors(p);
}

// Página publicada num site: dá para mandar um link que já abre com o código
export const roomLink = (code) =>
  /^https?:$/.test(location.protocol) ? location.href.split("#")[0] + "#sala=" + code : "";

export function wireConnection(c, my) {
  c.on("open", () => {
    if (my) c.send({ t: "hi", v: NET_VERSION, name: S.heroName });
  });
  c.on("data", (m) => {
    if (!m || typeof m !== "object") return;
    if (!S.net) {
      if (m.t === "full") {
        destroyPeer();
        setLobbyStatus("Essa sala já tem dois jogadores.");
        return;
      }
      if (m.t !== "hi") return;
      if (m.v !== NET_VERSION) {
        c.close();
        setLobbyStatus(
          "Vocês estão com versões diferentes do jogo. Recarreguem a página ou usem o mesmo arquivo.",
        );
        return;
      }
      const other = cleanName(m.name);
      clearTimeout(joinT);
      S.ballId = 0;
      S.net = {
        my,
        conn: c,
        names: my ? [other, S.heroName] : [S.heroName, other],
        noPow: m.noPow === true,
        y: H / 2,
        seen: performance.now(),
        ping: null,
        tp: 0,
        ts: 0,
        th: 0,
      };
      if (!my) c.send({ t: "hi", v: NET_VERSION, name: S.heroName });
      $("online").close();
      enterMode("pvp");
      beep(880, 0.12);
      return;
    }
    if (c === S.net.conn) {
      S.net.seen = performance.now();
      receive(m);
    }
  });
  c.on("close", () => {
    if (S.net && S.net.conn === c) connectionLost();
  });
  c.on("error", () => {
    if (S.net && S.net.conn === c) connectionLost();
  });
}

export function connectionLost() {
  const other = playerName(1 - S.net.my);
  leaveOnline();
  if ($("guide").open) $("guide").close();
  S.phase = "end";
  S.power = null;
  S.orb = null;
  S.decoy = null;
  S.permanent = {};
  S.golden = false;
  applyTheme();
  $("levels").hidden = $("powsw").hidden = $("rules").hidden = true;
  showMessage("Conexão perdida", `${other} saiu ou a internet caiu`, "Menu", () => showScreen("home"));
}

export function receive(m) {
  const live = S.phase === "play" || S.phase === "pause";
  if (m.t === "p") S.net.y = safeNumber(m.y, 0, H, H / 2);
  else if (m.t === "ping") send({ t: "pong", x: m.x });
  else if (m.t === "pong") {
    S.net.ping = Math.max(0, Math.round(performance.now() - m.x));
    renderPing();
  } else if (m.t === "pause") {
    if (S.phase === "play") togglePause(true);
  } else if (m.t === "ball") {
    const b = m.b || {},
      dc = m.dc;
    // de quem entrou na sala só vale a rebatida dele, e só quando a bola vai para o lado dele
    if (
      !Number.isInteger(m.n) ||
      m.n < S.ballId ||
      (!S.net.my && (m.n !== S.ballId + 1 || b.by !== 1 || !(b.vx < 0) || !live))
    )
      return;
    if (m.n > S.ballId && b.by !== null) beep(b.f ? 620 : b.by ? 360 : 460);
    S.ballId = m.n;
    S.trail = [];
    S.delay = safeNumber(m.d, 0, 2);
    S.rally = safeNumber(m.r, 0, 1e5);
    S.ball = {
      x: safeNumber(b.x, -20, W + 20, W / 2),
      y: safeNumber(b.y, BALL_R, H - BALL_R, H / 2),
      vx: safeNumber(b.vx, -4000, 4000),
      vy: safeNumber(b.vy, -4000, 4000),
      s: safeNumber(b.s, 0, S.cfg.max, S.cfg.ball),
      by: b.by === 0 || b.by === 1 ? b.by : null,
      f: b.f === true,
      c: safeNumber(b.c, -1e4, 1e4),
    };
    S.decoy = dc
      ? {
          x: safeNumber(dc.x, -20, W + 20, W / 2),
          y: safeNumber(dc.y, BALL_R, H - BALL_R, H / 2),
          vx: safeNumber(dc.vx, -4000, 4000),
          vy: safeNumber(dc.vy, -4000, 4000),
          trail: [],
        }
      : null;
  } else if (!S.net.my) {
    // recebido por quem criou a sala
    if (m.t === "miss" && m.n === S.ballId && live && S.ball.vx > 0) scorePoint(0);
    else if (m.t === "resume") resumeMatch();
  } else if (m.t === "cfg" || m.t === "start") {
    if (!LEVELS[m.lv]) return;
    S.net.noPow = m.noPow === true;
    if (m.t === "cfg") {
      if ($("guide").open) $("guide").close();
      chooseLevel(m.lv);
      return;
    }
    if ($("guide").open) $("guide").close();
    applyLevel(m.lv);
    resetMatch();
    S.delay = 0;
    runMatch();
  } else if (m.t === "run") {
    if (S.phase === "pause") runMatch();
  } else if (m.t === "note") showToast(String(m.x).slice(0, 80));
  else if (m.t === "s") {
    const okP = (p) => (p && POWERS[p.k] ? p : null);
    S.score = [safeNumber(m.sc?.[0], 0, GOAL), safeNumber(m.sc?.[1], 0, GOAL)];
    S.powerCount = [safeNumber(m.got?.[0], 0, 999), safeNumber(m.got?.[1], 0, 999)];
    S.power = okP(m.power);
    S.orb = okP(m.orb);
    S.permanent = {};
    for (const k in m.perm || {})
      if (POWERS[k]) S.permanent[k] = { t: safeNumber(m.perm[k].t, 0, 1e6), w: m.perm[k].w === 1 ? 1 : 0 };
    if (S.golden !== (m.golden === true)) {
      S.golden = !S.golden;
      applyTheme();
    }
    updatePowerInfo();
  } else if (m.t === "end") {
    const w = m.w === 1 ? 1 : 0;
    S.score = [safeNumber(m.sc?.[0], 0, GOAL), safeNumber(m.sc?.[1], 0, GOAL)];
    S.phase = "end";
    S.power = null;
    S.orb = null;
    S.decoy = null;
    S.permanent = {};
    S.golden = false;
    applyTheme();
    showMessage(
      `${playerName(w)} venceu!`,
      `${String(m.x).slice(0, 60)}. ${playerName(0)} pode começar outra`,
      "",
    );
    if (w === 1) throwConfetti();
  }
}

// Envia a minha barra 30 vezes por segundo e, de quem criou a sala, o estado da partida 12 vezes
export function netTick(dt) {
  if (S.phase === "play") {
    if ((S.net.tp += dt) >= 1 / 30) {
      S.net.tp = 0;
      send({ t: "p", y: Math.round((S.net.my ? S.rightY : S.leftY) * 10) / 10 });
    }
    if (!S.net.my && (S.net.ts += dt) >= 1 / 12) {
      S.net.ts = 0;
      send({
        t: "s",
        sc: S.score,
        got: S.powerCount,
        power: S.power,
        perm: S.permanent,
        orb: S.orb,
        golden: S.golden,
      });
    }
  }
}

setInterval(() => {
  if (!S.net) return;
  send({ t: "ping", x: performance.now() });
  if (performance.now() - S.net.seen > 15000) connectionLost();
}, 1000);

addEventListener("pagehide", () => {
  if (S.net) leaveOnline();
});

$("o-host").onclick = () => hostRoom();

$("o-f").onsubmit = (e) => {
  e.preventDefault();
  joinRoom();
};

$("o-x").onclick = () => $("online").close();

$("online").addEventListener("close", () => {
  if (!S.net) destroyPeer();
});

$("o-copy").onclick = async () => {
  const c = $("o-code").textContent,
    t = roomLink(c) || c;
  try {
    await navigator.clipboard.writeText(t);
    $("o-copy").textContent = "Copiado!";
  } catch (e) {
    getSelection().selectAllChildren($("o-code"));
    setLobbyStatus("Selecione o código e copie. Esperando o seu amigo entrar...");
  }
};

$("powsw").onclick = () => {
  if (S.net && !S.net.my) {
    S.net.noPow = !S.net.noPow;
    chooseLevel(S.level);
  }
};
