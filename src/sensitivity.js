// Sensibilidade do mouse e do dedo, escolhida na barra da tela de jogo e guardada em cada aparelho
import { S } from "./state.js";
import { H } from "./config.js";
import { $, clamp, load, save } from "./utils.js";

export const SENS_MIN = 50;
export const SENS_MAX = 200;
export const TOUCH_GAIN = 1.3; // quanto a barra anda por deslize em 100%

export const validSens = (v) => (Number.isFinite(v) ? clamp(Math.round(v), SENS_MIN, SENS_MAX) : 100);

// Mouse: afasta ou aproxima do centro da quadra. "reach" é a menor distância, em unidades da quadra, do centro
// até a borda da janela: o ganho nunca cai a ponto de a barra não alcançar os cantos.
export function mouseTarget(y, sens, reach) {
  const gain = Math.max(sens / 100, H / 2 / Math.max(H / 2, reach));
  return H / 2 + (y - H / 2) * gain;
}

function show() {
  $("sens").value = S.sensitivity;
  $("sens-v").textContent = `${S.sensitivity}%`;
}

S.sensitivity = validSens(load("bb-sens", 100));
$("sens").min = SENS_MIN;
$("sens").max = SENS_MAX;
$("sens").oninput = () => {
  S.sensitivity = validSens(Number($("sens").value));
  save("bb-sens", S.sensitivity);
  show();
};
show();
