import { S } from "../state.js";
import { ACTS, BASE_POWERS, EXTREME_POWERS, OPPONENTS, W } from "../config.js";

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

export const barHeight = (i) =>
  (i && !isPvp() ? S.cfg.pc : S.cfg.me) *
  (isActive("barra", i) ? 2 : 1) *
  (isActive("miragem", i) && (i ? S.ball.x < W / 2 : S.ball.x > W / 2) ? 3 : 1);

export const isHidden = (i) => isActive("some", 1 - i) && S.permanent.some?.t % 10 < 2;

// Todos têm a mesma chance; no extremo, o que já saiu na partida não se repete
// "Inverter rival" e "Isca" só existem no PvP e no ONLINE
export const powerKinds = () => {
  const a = isExtreme() ? EXTREME_POWERS : BASE_POWERS;
  return isPvp() ? [...a, "invert", "isca"] : a;
};

export const powerPool = () =>
  isExtreme() ? powerKinds().filter((k) => !S.drawn.includes(k)) : powerKinds();

export const isWithoutPowers = () => (isPvp() ? (S.net ? S.net.noPow : S.noPowers) : S.act === ACTS.length);

// A partida é em sets? Na campanha, nunca
export const withSets = () => S.mode !== "camp" && (S.net?.my ? S.net.bySets : S.bySets);

// No extremo, só pessoas pegam poderes
export const canCollect = (i) => i === 0 || isPvp() || !isExtreme();
