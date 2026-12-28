import { S } from "../state.js";
import { EXTREME_MAX, GOAL, OPPONENTS, ORB_LIFE, POWERS, POWER_TIME, SETS, ZAP } from "../config.js";
import { hasGolden, isExtreme, isPvp, isWithoutPowers, powerKinds, withSets } from "../game/rules.js";
import { $ } from "../utils.js";
import { iconUrl } from "./power-art.js";

// Informativo do modo: regras e poderes
export const ABOUT_SOLO = {
  facil: "A bola começa lenta, sua barra é grande e o computador demora a reagir. Bom para aprender.",
  medio: "Partida equilibrada: o computador já tenta mirar longe da sua barra.",
  dificil: "A bola tem a mesma velocidade do modo extremo, sua barra é menor e o computador erra pouco.",
  extremo:
    "A bola é tão rápida quanto no difícil, mas sua barra é a menor, a do computador é a maior e a quadra fica vermelha.",
};

export const ABOUT_PVP = {
  facil: "Bola lenta e barras grandes.",
  medio: "Bola em velocidade média e barras um pouco menores.",
  dificil: "Bola muito rápida e barras pequenas.",
  extremo: "Bola muito rápida, barras mínimas e quadra vermelha.",
};

export function openGuide() {
  const x = isExtreme(),
    c = S.mode === "camp" && OPPONENTS[S.stage];
  $("g-t").textContent = c ? c.n : "Modo " + S.cfg.n.toLowerCase();
  const li = [...powerKinds(), ...(x ? [] : ["roleta"]), ...(hasGolden() ? ["golden"] : [])]
    .map(
      (p) =>
        `<li><b style='--icon:${iconUrl(p)}'></b><span><strong>${POWERS[p].n}</strong><br>${POWERS[p].d}${p === "prev" && !isPvp() ? " Com o computador, ele passa a errar bem menos." : ""}</span></li>`,
    )
    .join("");
  $("g-b").innerHTML = `<p>${c ? c.d : isPvp() ? ABOUT_PVP[S.level] : ABOUT_SOLO[S.level]}</p>
<h3>Como funciona</h3>
<p>${
    S.net
      ? `Você é a barra da ${S.net.my ? "direita" : "esquerda"}. Mova com o mouse, o dedo, W/S ou as setas.`
      : isPvp()
        ? "O Jogador 1 fica na esquerda e usa W e S. O Jogador 2 fica na direita e usa as setas. Em tela de toque, cada um arrasta o dedo no seu lado."
        : "Você é a barra da esquerda. Mova com o mouse, o dedo, W/S ou as setas."
  } ${withSets() ? `Cada set vai até ${GOAL} pontos, e vence a partida quem ganhar ${SETS} sets.` : `Vence quem fizer ${GOAL} pontos.`}</p>
<p>A bola acelera ${Math.round((S.cfg.acc - 1) * 100)}% a cada rebatida. Quanto mais longe do centro da barra ela bater, mais inclinada ela sai.</p>
${c?.acts ? `<p>A cada ${ZAP.every} segundos, ele lança um raio no lugar onde você estava. A linha que pisca avisa: saia dali, ou a sua barra fica ${ZAP.stun} segundo parada.</p>` : ""}
${c ? `<p>${c.acts ? "Se perder, você pode tentar de novo." : "Se perder, a campanha recomeça do primeiro oponente."} Se sair no meio de uma partida, só o placar se perde: você volta no mesmo oponente.</p>` : ""}
${
  isWithoutPowers()
    ? `<p>Esta partida é sem poderes. ${S.net ? "Quem criou a sala pode ligar os poderes abaixo da quadra." : "Para jogar com eles, volte ao Menu e entre no PvP de novo."}</p>`
    : `${withSets() ? "<p>A cada set, os poderes começam do zero. O que vale “até o fim” ou decide a partida, como o Golden point, vale só para o set.</p>" : ""}<h3>Como pegar poderes</h3>
<p>Uma ficha aparece no meio da quadra e fica ${ORB_LIFE} segundos. Rebata a bola de modo que ela passe pela ficha. ${isPvp() ? "Os dois jogadores podem pegar." : x ? "Aqui só você pode pegar." : "O computador também pode pegar!"} ${
        x
          ? `Ela traz sempre uma interrogação: a roleta gira e sorteia um dos poderes abaixo. São no máximo ${EXTREME_MAX} por partida${isPvp() ? ", somando os dois jogadores" : ""}, sem repetir, e cada um vale até o fim.`
          : `O desenho mostra qual é o poder, e os pontos em volta, quanto tempo a ficha ainda fica. Cada um dura ${POWER_TIME} segundos e não há limite por partida.`
      }</p>
<h3>Poderes</h3><ul>${li}</ul>${x ? `<p>${hasGolden() ? "Fora o Golden point, todos" : "Todos"} têm a mesma chance de sair.</p>` : ""}`
}`;
  $("g-play").hidden = !!S.net && S.net.my === 1;
  $("guide").showModal();
  $("g-b").scrollTop = 0;
}
