// Caixa de confirmação: recomeçar a campanha contra o JOSÉLIO e sair do DUELO ou do ONLINE pelo Menu
import { OPPONENTS } from "../config.js";
import { S } from "../state.js";
import { $, save } from "../utils.js";

let go = () => {};

// yes: texto do botão que confirma; then: o que ele faz
export function ask(title, text, yes, then) {
  $("sure-t").textContent = title;
  $("sure-p").textContent = text;
  $("sure-yes").textContent = yes;
  go = then;
  $("sure").showModal();
}

// then: o que fazer com a campanha já de volta ao começo
export function restartCampaign(then) {
  const restart = () => {
    S.stage = 0;
    save("bb-camp2", 0);
    then();
  };
  if (!OPPONENTS[S.stage].acts) return restart();
  ask(
    "Reiniciar campanha?",
    "Você volta ao primeiro oponente e perde o seu lugar contra o JOSÉLIO.",
    "Reiniciar",
    restart,
  );
}

$("sure-no").onclick = () => $("sure").close();
$("sure-yes").onclick = () => {
  $("sure").close();
  go();
};
