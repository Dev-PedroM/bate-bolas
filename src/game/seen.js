// O que o jogador já viu neste aparelho, pela chave do oponente ("m", em config.js).
import { load, save } from "../utils.js";

const list = (key) => {
  const saved = load(key, []);
  return Array.isArray(saved) ? saved : [];
};
const has = (key, who) => list(key).includes(who);
const mark = (key, who) => !has(key, who) && save(key, [...list(key), who]);

// Cenas de vitória vistas até o fim: na primeira vez, elas não podem ser puladas
export const hasSeen = (who) => has("bb-seen", who);
export const markSeen = (who) => mark("bb-seen", who);
// Oponentes enfrentados até o fim da partida, ganhando ou perdendo. Quem viu a cena de vitória também já enfrentou
export const hasMet = (who) => has("bb-met", who) || hasSeen(who);
export const markMet = (who) => mark("bb-met", who);
