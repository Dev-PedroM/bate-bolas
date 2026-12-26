// Mapas do DUELO e do ONLINE: os cenários de ui/scenery.js, escolhidos por quem joga ou por quem criou a sala.
import { MAPS } from "../config.js";
import { isPvp } from "../game/rules.js";
import { S } from "../state.js";
import { load, save } from "../utils.js";

export const RANDOM = "random"; // a escolha "Aleatório"
const DEFAULT = "arena";

export const validMap = (k) => (typeof k === "string" && Object.hasOwn(MAPS, k) ? k : DEFAULT);
const validPick = (k) => (k === RANDOM ? k : validMap(k));

// Um mapa qualquer, todos com a mesma chance; "except" fica de fora, para não sair o mesmo duas vezes seguidas
export function randomMap(except) {
  const all = Object.keys(MAPS).filter((k) => k !== except);
  return all[(Math.random() * all.length) | 0];
}

// O próximo sorteio, sem repetir o mapa em que já se jogou
export const drawMap = () => randomMap(S.mapUsed ? S.map : null);

// O mapa que vale agora: quem entrou na sala segue o de quem criou
export const currentMap = () => (S.net?.my ? validMap(S.net.map) : S.map);

// pick é a escolha (um mapa ou RANDOM) e map, o que saiu no sorteio
export function chooseMap(pick, map = pick) {
  S.mapPick = validPick(pick);
  S.map = validMap(map);
  S.mapUsed = false;
  save("bb-map", S.mapPick);
}

// Chamada no começo de cada partida: no Aleatório, a revanche sorteia outro mapa
export function mapForMatch() {
  if (!isPvp() || S.net?.my) return;
  if (S.mapPick === RANDOM && S.mapUsed) S.map = drawMap();
  S.mapUsed = true;
}

S.mapPick = validPick(load("bb-map", DEFAULT));
if (S.mapPick !== RANDOM) S.map = S.mapPick;
