import { S } from "../state.js";
import { enterMode } from "../ui/screens.js";
import { $, cleanName, save } from "../utils.js";

// Caixa de nomes antes da campanha e do PvP
export function openNamesDialog(m) {
  const two = m === "pvp";
  $("names").dataset.m = m;
  $("nm-t").textContent = two ? "Quem vai jogar?" : "Qual é o seu nome?";
  $("nm-l1").textContent = two ? "Jogador 1 (esquerda, W e S)" : "Seu nome";
  $("nm-2").hidden = $("nm-p").hidden = !two;
  setPowerChoice(S.noPowers);
  $("nm1").value = two ? S.duoNames[0] : S.heroName;
  $("nm2").value = S.duoNames[1];
  $("names").showModal();
  $("nm1").focus();
  $("nm1").select();
}

let pickNo = false;

export function setPowerChoice(v) {
  pickNo = v;
  $("p-on").setAttribute("aria-pressed", !v);
  $("p-off").setAttribute("aria-pressed", v);
}

$("p-on").onclick = () => setPowerChoice(false);

$("p-off").onclick = () => setPowerChoice(true);

$("nm-f").onsubmit = (e) => {
  e.preventDefault();
  const m = $("names").dataset.m;
  if (m === "pvp") {
    S.duoNames = [cleanName($("nm1").value), cleanName($("nm2").value)];
    save("bb-duo", S.duoNames);
    S.noPowers = pickNo;
    save("bb-nopow", S.noPowers);
  } else {
    S.heroName = cleanName($("nm1").value);
    save("bb-name", S.heroName);
  }
  $("names").close();
  enterMode(m);
};

$("nm-x").onclick = () => $("names").close();
