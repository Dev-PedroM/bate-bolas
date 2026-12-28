import { S } from "./state.js";
import { beep } from "./audio.js";
import {
  BALL_R,
  GOAL,
  H,
  LEVELS,
  NET_VERSION,
  POWERS,
  SETS,
  STUN_SERVERS,
  TURN_SERVERS,
  W,
} from "./config.js";
import { scorePoint } from "./game/engine.js";
import { nextSet, resetMatch, resumeMatch, runMatch, togglePause } from "./game/match.js";
import { validMap } from "./game/maps.js";
import { playerName } from "./game/rules.js";
import { throwConfetti } from "./ui/confetti.js";
import { renderPing, renderSets, announce, updatePowerInfo } from "./ui/hud.js";
import { applyLevel, chooseLevel, enterMode, showMessage, showScreen } from "./ui/screens.js";
import { openMaps } from "./ui/maps.js";
import { applyTheme } from "./ui/theme.js";
import { $, cleanName, copyText, markPick, onPick, safeNumber, save } from "./utils.js";
import { Peer } from "peerjs";

// ===== Modo ONLINE =====
// Letras que não se confundem entre si, nem na fonte do jogo
export const CODE_LETTERS = "ACDEFHJKLMNPRTUVWXY";

export const ROOM_PREFIX = "bate-bolas-";

export const peerOpts = {
  debug: 0,
  config: { iceServers: [{ urls: STUN_SERVERS }, ...TURN_SERVERS] },
};

const RETRY = 4000; // espera por uma resposta da sala antes de chamar de novo

const FIND_LIMIT = 60000; // tempo procurando a sala

const LINK_LIMIT = 20000; // tempo para ligar os aparelhos depois de achar a sala

let peer = null;

let ready = false; // o servidor de salas já aceitou este aparelho

let joinT = 0;

let tryT = 0;

let reconnectT = 0;

const COPY_LABEL = "Copiar Código";

let copiedT = 0;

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
  markPick($("o-p"), S.noPowers);
  markPick($("o-s"), S.bySets);
  setLobbyStatus("");
  $("online").showModal();
  $(code ? "o-in" : "o-name").focus();
}

export function destroyPeer() {
  for (const t of [joinT, tryT, reconnectT]) clearTimeout(t);
  const p = peer;
  peer = null;
  ready = false;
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

// Volta ao servidor de salas com o mesmo código
function reconnect(p) {
  if (p === peer && !S.net && p.disconnected && !p.destroyed) p.reconnect();
}

export function watchPeer(p) {
  p.on("open", () => {
    if (p === peer) ready = true;
  });
  // No celular, sair do navegador para mandar o código derruba esta ligação: a sala precisa sobreviver a isso
  p.on("disconnected", () => {
    if (p !== peer || S.net || !ready) return;
    setLobbyStatus("A ligação com o servidor de salas caiu. Reconectando...");
    clearTimeout(reconnectT);
    reconnectT = setTimeout(() => reconnect(p), 1000);
  });
  p.on("error", (e) => {
    if (p !== peer || S.net) return;
    if (e.type === "peer-unavailable") {
      setLobbyStatus(
        "Procurando a sala... Confira o código. Se o seu amigo saiu do jogo para mandar o código, peça para ele voltar.",
      );
      return;
    }
    if (ready) return; // quedas depois de entrar são tratadas em "disconnected"
    destroyPeer();
    $("o-a").hidden = false;
    $("o-b").hidden = true;
    setLobbyStatus("Não consegui chegar ao servidor de salas. Confira a internet e tente de novo.");
  });
}

// De volta ao navegador depois de um tempo fora: a ligação pode ter morrido sem avisar, então é refeita
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    hiddenAt = Date.now();
    return;
  }
  if (!peer || S.net || !ready) return;
  if (!peer.disconnected && Date.now() - hiddenAt > 5000) peer.disconnect();
  reconnect(peer);
});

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
    $("o-copy").textContent = COPY_LABEL;
    setLobbyStatus("Esperando o seu amigo entrar... Depois de mandar o código, volte para esta tela.");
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
    if (e.type === "unavailable-id" && p === peer && !ready && tries < 3) hostRoom(tries + 1);
  });
  watchPeer(p);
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
  let c = null;
  const waiting = () => p === peer && !S.net;
  const answered = () => !!c?.peerConnection?.remoteDescription;
  const giveUp = (text) => {
    if (!waiting()) return;
    destroyPeer();
    setLobbyStatus(text);
  };
  // Chama a sala de novo até ela responder: quem criou pode estar fora do navegador, mandando o código
  const call = () => {
    if (!waiting() || p.disconnected || answered()) return;
    c?.close();
    c = p.connect(ROOM_PREFIX + code, { reliable: true, serialization: "json" });
    wireConnection(c, 1);
    clearTimeout(tryT);
    tryT = setTimeout(() => {
      if (!waiting()) return;
      if (!answered()) return call();
      setLobbyStatus("Sala encontrada. Ligando os dois aparelhos...");
      clearTimeout(joinT);
      joinT = setTimeout(
        () =>
          giveUp(
            "Achei a sala, mas não consegui ligar os dois aparelhos: a rede de um de vocês bloqueia esse tipo de conexão. Tentem os dois no mesmo Wi-Fi ou troquem de rede.",
          ),
        LINK_LIMIT,
      );
    }, RETRY);
  };
  p.on("open", call);
  joinT = setTimeout(
    () => giveUp("Sala não encontrada. Confira o código e se o seu amigo ainda está com a sala aberta."),
    FIND_LIMIT,
  );
  watchPeer(p);
}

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
        // Quem criou a sala responde antes de fechar, para o convidado também saber o motivo
        if (my) destroyPeer();
        else {
          c.send({ t: "hi", v: NET_VERSION });
          setTimeout(() => c.close(), 500);
        }
        setLobbyStatus(
          "Vocês estão com versões diferentes do jogo. Recarreguem a página ou usem o mesmo arquivo.",
        );
        return;
      }
      const other = cleanName(m.name);
      for (const t of [joinT, tryT, reconnectT]) clearTimeout(t);
      S.ballId = 0;
      S.net = {
        my,
        conn: c,
        names: my ? [other, S.heroName] : [S.heroName, other],
        noPow: !my && S.noPowers, // quem entrou recebe as escolhas na mensagem "cfg"
        bySets: false,
        map: validMap(),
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
  for (const d of ["guide", "maps", "sure"]) if ($(d).open) $(d).close();
  S.phase = "end";
  S.power = null;
  S.orb = null;
  S.decoy = null;
  S.permanent = {};
  S.golden = false;
  applyTheme();
  $("levels").hidden = $("powsw").hidden = $("mapsw").hidden = $("rules").hidden = true;
  showMessage("Conexão perdida", `${other} saiu ou a internet caiu`, "Menu", () => showScreen("home"));
}

const readSets = (m) => [0, 1].map((i) => safeNumber(m.sets?.[i], 0, SETS));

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
    S.net.bySets = m.bySets === true;
    S.net.map = validMap(m.map);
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
  } else if (m.t === "map") S.net.map = validMap(m.map);
  else if (m.t === "set") {
    if (!live) return;
    S.sets = readSets(m);
    S.delay = 0;
    nextSet();
  } else if (m.t === "run") {
    if (S.phase === "pause") runMatch();
  } else if (m.t === "note") announce(String(m.x).slice(0, 80));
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
    S.sets = readSets(m);
    renderSets();
    S.phase = "end";
    S.winner = w;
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

onPick($("o-p"), (v) => save("bb-nopow", (S.noPowers = v)));

onPick($("o-s"), (v) => save("bb-sets", (S.bySets = v)));

// quem cria a sala escolhe o mapa antes
$("o-host").onclick = () => openMaps("Criar sala", () => hostRoom());

$("o-f").onsubmit = (e) => {
  e.preventDefault();
  joinRoom();
};

$("o-x").onclick = () => $("online").close();

$("online").addEventListener("close", () => {
  if (!S.net) destroyPeer();
});

$("o-copy").onclick = async () => {
  if (await copyText($("o-code").textContent, $("online"))) {
    $("o-copy").textContent = "Copiado!";
    clearTimeout(copiedT);
    copiedT = setTimeout(() => ($("o-copy").textContent = COPY_LABEL), 2000);
    return;
  }
  getSelection().selectAllChildren($("o-code"));
  setLobbyStatus("Não consegui copiar. Selecione o código e copie. Esperando o seu amigo entrar...");
};

$("powsw").onclick = () => {
  if (S.net && !S.net.my) {
    S.net.noPow = !S.net.noPow;
    chooseLevel(S.level);
  }
};
