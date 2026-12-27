// A luta em fases do último oponente (ACTS, em config.js) e as cenas de passagem entre elas.
// S.act é a fase atual (1, 2 ou 3; 0 nas outras partidas) e S.cut, a cena que está passando: { kind, t }.
// Na primeira vez, ninguém avisa que há mais de uma fase: os sets só aparecem depois do raio.
import { S } from "../state.js";
import { beep, boom, crumble, growl, thunder } from "../audio.js";
import { ACTS, H, LEVELS, OPPONENTS, TICK } from "../config.js";
import { serve } from "../game/engine.js";
import { resetPowers } from "../game/powers.js";
import { announce, renderSets } from "../ui/hud.js";
import { clamp, save } from "../utils.js";

// Instantes das cenas, em segundos. raiva: fase 1 para a 2; queda: fase 2 para a 3
export const T = {
  raiva: { tremor: 0.9, dissolve: 2.7, raio: 5.7, fim: 8 },
  queda: { tremor: 0.5, raio: 1.7, fim: 4.6 },
};

const bossActs = () => (S.mode === "camp" && OPPONENTS[S.stage]?.acts ? ACTS : null);

// Troca os números, zera o placar e guarda os sets já vencidos
function setAct(n) {
  const o = OPPONENTS[S.stage];
  S.act = n;
  S.actTime = 0;
  S.cfg = { ...LEVELS[o.lv], ...o.x, ...ACTS[n - 1].x };
  S.score = [0, 0];
  S.sets = [n - 1, 0];
  S.trail = [];
}

// Chamado em toda partida nova: só o último oponente tem fases
export function firstAct() {
  S.cut = null;
  S.act = 0;
  if (bossActs()) setAct(1);
  renderSets();
}

// O jogador venceu a fase. Devolve false na última, quando a partida acaba como as outras
export function endAct() {
  if (!S.act || S.act >= ACTS.length) return false;
  S.cut = { kind: S.act === 1 ? "raiva" : "queda", t: 0 };
  S.ball.vx = S.ball.vy = 0;
  S.trail = [];
  S.orb = S.power = S.decoy = null;
  return true;
}

// O raio: muda a fase por trás do clarão
function strike() {
  setAct(S.act + 1);
  resetPowers();
  S.thunderAt = performance.now();
  thunder();
  S.known = true;
  save("bb-fases", true);
  renderSets();
  const left = ACTS.length - S.act + 1;
  announce(left > 1 ? `Ainda não acabou: faltam ${left} sets` : "Último set");
}

// Painel de testes: começa direto na fase n
export function jumpToAct(n) {
  if (!S.act) return;
  S.cut = null;
  setAct(n);
  resetPowers();
  renderSets();
  serve(-1);
}

// Anda com a cena de passagem
export function tickCut(dt) {
  const { kind, t } = S.cut;
  const times = T[kind];
  const now = (S.cut.t = t + dt);
  const at = (moment) => t < moment && now >= moment;
  if (at(times.tremor)) growl(times.raio - times.tremor);
  if (at(times.dissolve)) crumble(times.raio - times.dissolve);
  if (at(times.raio)) strike();
  if (now < times.fim) return;
  S.cut = null;
  S.rightY = clamp(S.rightY, S.cfg.pc / 2, H - S.cfg.pc / 2);
  serve(-1);
  S.delay = 0;
  S.countdown = 3 * TICK;
  beep(440, 0.08);
}

// Silêncio desde o último ponto até o raio
export const isMuted = () => !!S.cut && S.cut.t < T[S.cut.kind].raio;
export const actSong = () => (S.act ? ACTS[S.act - 1].m : S.rival);
export const isFalling = () => S.act === ACTS.length;

// Última fase: ele se arrasta. Para os sete pontos caberem na música, a barra dele cansa conforme demora a sair o
// próximo ponto, e recupera um pouco do fôlego quando os pontos saem depressa demais
export function weakSpeed() {
  const { pace, slow, tired, fresh } = ACTS.at(-1);
  const late = S.actTime - (S.score[0] + 0.5) * pace;
  return clamp(slow - late * 22, tired, fresh);
}

// Ponto do jogador na última fase: a tela pisca em vermelho e o cenário desaba (ui/scenery-storm.js)
export function wound() {
  if (!isFalling()) return;
  S.woundAt = performance.now();
  boom();
}
