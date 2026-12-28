// Cenas de vitória que o jogador já viu até o fim neste aparelho, pela chave do oponente ("m", em config.js).
// Na primeira vez, elas não podem ser puladas.
import { load, save } from "../utils.js";

const list = () => {
  const saved = load("bb-seen", []);
  return Array.isArray(saved) ? saved : [];
};
export const hasSeen = (who) => list().includes(who);
export const markSeen = (who) => !hasSeen(who) && save("bb-seen", [...list(), who]);
