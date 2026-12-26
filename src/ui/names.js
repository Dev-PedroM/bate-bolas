import { S } from "../state.js";
import { openMaps } from "../ui/maps.js";
import { enterMode } from "../ui/screens.js";
import { $, cleanName, markPick, onPick, save } from "../utils.js";

// O que está marcado na caixa; só passa a valer ao clicar em Continuar
let pickNo = false;
let pickSets = false;

// Caixa de nomes antes da campanha e do PvP
export function openNamesDialog(m) {
  const two = m === "pvp";
  $("names").dataset.m = m;
  $("nm-t").textContent = two ? "Quem vai jogar?" : "Qual é o seu nome?";
  $("nm-l1").textContent = two ? "Jogador 1 (esquerda, W e S)" : "Seu nome";
  $("nm-2").hidden = $("nm-s").hidden = $("nm-p").hidden = !two;
  markPick($("nm-p"), (pickNo = S.noPowers));
  markPick($("nm-s"), (pickSets = S.bySets));
  $("nm1").value = two ? S.duoNames[0] : S.heroName;
  $("nm2").value = S.duoNames[1];
  $("names").showModal();
  $("nm1").focus();
  $("nm1").select();
}

onPick($("nm-p"), (v) => (pickNo = v));

onPick($("nm-s"), (v) => (pickSets = v));

$("nm-f").onsubmit = (e) => {
  e.preventDefault();
  // no DUELO, falta o mapa: Voltar cai de novo nesta caixa
  if ($("names").dataset.m === "pvp") openMaps("Jogar", start);
  else start();
};

function start() {
  const m = $("names").dataset.m;
  if (m === "pvp") {
    S.duoNames = [cleanName($("nm1").value), cleanName($("nm2").value)];
    save("bb-duo", S.duoNames);
    S.noPowers = pickNo;
    save("bb-nopow", S.noPowers);
    S.bySets = pickSets;
    save("bb-sets", S.bySets);
  } else {
    S.heroName = cleanName($("nm1").value);
    save("bb-name", S.heroName);
  }
  $("names").close();
  enterMode(m);
}

$("nm-x").onclick = () => $("names").close();
