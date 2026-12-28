import { S } from "../state.js";
import {
  ACTS,
  BALL_R,
  BASE_POWERS,
  BLACKOUT,
  EXTREME_POWERS,
  FIRST_ACT_ONLY,
  OPPONENTS,
  SLIP,
  SPLIT,
  W,
  WIND,
} from "../config.js";

export const inDuel = () =>
  S.mode === "camp" && S.screen === "game" && (S.phase === "play" || S.phase === "pause");

export const isExtreme = () => S.level === "extremo";

export const isPvp = () => S.mode === "pvp";

export const playerName = (i) =>
  S.net
    ? S.net.names[i] || "Jogador " + (i + 1)
    : isPvp()
      ? S.duoNames[i] || "Jogador " + (i + 1)
      : i
        ? S.mode === "camp"
          ? OPPONENTS[S.stage].n
          : "Computador"
        : (S.mode === "camp" && S.heroName) || "Você";

// O poder k está ativo? Com w, só se o dono for esse lado
export const isActive = (k, w) => {
  if (S.permanent[k]) return w === undefined || S.permanent[k].w === w;
  return (
    !isExtreme() &&
    !!S.power &&
    S.power.k === k &&
    !(S.power.spin > 0) &&
    (w === undefined || S.power.w === w)
  );
};

// Uma passiva fez isso com a barra desse lado? No JOSÉLIO, elas se acumulam (game/passives.js e game/payback.js)
const isHurt = (i, what) => (i ? !!S.payback?.hurts.includes(what) : S.hurt === what);

const ownHeight = (i) =>
  (i && !isPvp() ? S.cfg.pc : S.cfg.me) * (isHurt(i, "menor") ? 2 / 3 : 1) * (isActive("barra", i) ? 2 : 1);

export const barHeight = (i) =>
  ownHeight(i) * (isActive("miragem", i) && (i ? S.ball.x < W / 2 : S.ball.x > W / 2) ? 3 : 1);

// Parte da barra que existe de verdade: contra o JOSÉLIO, a Barra miragem é só imagem. Ela não encosta nas paredes, e o
// jogador consegue ir até os cantos para fugir do raio
export const solidHeight = (i) => (S.act ? ownHeight(i) : barHeight(i));

export const isHidden = (i) => isActive("some", 1 - i) && S.permanent.some?.t % 10 < 2;

// Barra rachada: de 0 a 1 enquanto a rachadura de aviso cresce, 2 com o buraco aberto e -1 com a barra inteira
export const crackStage = (i) => {
  if (isHurt(i, "rachada")) return 2; // linha da pipa do RALÉZITO
  if (!isActive("rachada", i)) return -1;
  const t = (S.permanent.rachada?.t ?? 0) % SPLIT.every;
  return t < SPLIT.warn ? t / SPLIT.warn : t < SPLIT.warn + SPLIT.open ? 2 : -1;
};

// Barra rachada: a bola encosta na barra desse lado? Pelo buraco do meio, ela passa
export const touchesBar = (i) => {
  const d = Math.abs(S.ball.y - (i ? S.rightY : S.leftY));
  return d <= barHeight(i) / 2 + BALL_R && !(crackStage(i) === 2 && d < SLIP);
};

// Ventania: para onde o vento sopra agora: 1 para baixo, -1 para cima, 0 parado. "dir" é o lado da primeira rajada
export const windDir = () => {
  const p = S.permanent.ventania;
  if (!p) return 0;
  const cycle = WIND.blow + WIND.calm;
  if (p.t % cycle >= WIND.blow) return 0;
  return Math.floor(p.t / cycle) % 2 ? -p.dir : p.dir;
};
// O vento está pegando a bola? Só quando ela vai para quem pegou o poder
export const inWind = () => windDir() !== 0 && (S.permanent.ventania.w ? S.ball.vx > 0 : S.ball.vx < 0);
// Aceleração vertical do vento sobre a bola: o desvio é o mesmo em qualquer velocidade
export const windPush = () => (inWind() ? (windDir() * WIND.push * S.ball.vx ** 2) / W : 0);

// Apagão: está escuro agora? Na pausa e na contagem, a luz volta
export const isDark = () => {
  if (S.screen !== "game" || S.phase !== "play" || S.countdown > 0 || S.cut || !S.permanent.apagao)
    return false;
  const t = S.permanent.apagao.t % BLACKOUT.every;
  return t >= BLACKOUT.flash && t < BLACKOUT.flash + BLACKOUT.dark;
};

// Todos têm a mesma chance; no extremo, o que já saiu na partida não se repete
// "Inverter rival" e "Isca" só existem no PvP e no ONLINE
export const powerKinds = () => {
  const own = S.mode === "camp" && OPPONENTS[S.stage]?.powers;
  if (own) return own.filter((k) => S.act < 2 || !FIRST_ACT_ONLY.includes(k));
  const a = isExtreme() ? EXTREME_POWERS : BASE_POWERS;
  return isPvp() ? [...a, "invert", "isca"] : a;
};

export const powerPool = () =>
  isExtreme() ? powerKinds().filter((k) => !S.drawn.includes(k)) : powerKinds();

// Contra o JOSÉLIO não há Golden point: um ponto só acabaria com uma fase inteira
export const hasGolden = () => !(S.mode === "camp" && OPPONENTS[S.stage]?.acts);

export const isWithoutPowers = () => (isPvp() ? (S.net ? S.net.noPow : S.noPowers) : S.act === ACTS.length);

// A partida é em sets? Na campanha, nunca
export const withSets = () => S.mode !== "camp" && (S.net?.my ? S.net.bySets : S.bySets);

// No extremo, só pessoas pegam poderes
export const canCollect = (i) => i === 0 || isPvp() || !isExtreme();
