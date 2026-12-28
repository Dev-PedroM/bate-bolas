// Pergunta antes de recomeçar a campanha contra o JOSÉLIO, onde há mais a perder: na tela de derrota e abaixo da quadra
import { OPPONENTS } from "../config.js";
import { S } from "../state.js";
import { $, save } from "../utils.js";

let go = () => {};

// then: o que fazer com a campanha já de volta ao começo
export function restartCampaign(then) {
  go = () => {
    S.stage = 0;
    save("bb-camp2", 0);
    then();
  };
  if (OPPONENTS[S.stage].acts) $("sure").showModal();
  else go();
}

$("sure-no").onclick = () => $("sure").close();
$("sure-yes").onclick = () => {
  $("sure").close();
  go();
};
