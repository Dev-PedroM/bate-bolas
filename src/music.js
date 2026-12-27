// Toca a música do jogo: o tema (music-score.js) ou, na campanha, a do oponente e a do campeão (music-campaign.js).
// Os timbres ficam em music-synth.js.
import { S } from "./state.js";
import { audioContext } from "./audio.js";
import { actSong, isMuted } from "./game/acts.js";
import { steps } from "./music-score.js";
import { CAMPAIGN_MUSIC } from "./music-campaign.js";
import { createSynth } from "./music-synth.js";
import { $, clamp, load, save } from "./utils.js";

export const VOLUME = 0.4; // volume da música com a barra em 100%
const QUIET = 0.35; // quanto sobra dela na pausa
const TEMPO = { menu: 132, match: 144, extreme: 160 }; // batidas por minuto do tema

const THEME = { steps, gain: 1, swing: 0 };

let volume = 100; // % escolhida na barra de volume, guardada em cada aparelho
let trying = 0; // até este instante a música toca sem o desconto da pausa, para dar para ouvir o ajuste
let master;
let current = null; // música tocando
let channel; // canal só dela, para sumir suavemente na troca
let synth;
let next = 0; // próximo passo da partitura
let nextTime = 0;
let startFrom = 0; // passo em que a próxima troca de música começa

// Música escolhida no painel de testes (F2): toca em qualquer tela, até a escolha voltar para "Automática"
const devSong = () => import.meta.env.DEV && S.dev?.song;

const wanted = () =>
  S.sound && S.music && !document.hidden && !isMuted() && (devSong() || performance.now() >= S.musicFrom);
// S.rival só muda quando o próximo oponente se apresenta, para a vitória não revelar a música dele
export const chooseTrack = () =>
  CAMPAIGN_MUSIC[
    devSong() ||
      (S.screen === "champ"
        ? "campeao"
        : S.screen === "lost"
          ? "derrota"
          : S.screen === "game" && S.mode === "camp" && actSong())
  ] || THEME;
const tempo = () =>
  current.bpm ?? (S.screen !== "game" ? TEMPO.menu : S.level === "extremo" ? TEMPO.extreme : TEMPO.match);

export const validVolume = (v) => (Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : 100);
// O ouvido não percebe o volume em linha reta: ao quadrado, metade da barra soa perto da metade
export const loudness = (v) => VOLUME * (v / 100) ** 2;

// A música que toca uma vez só para depois do último passo; no painel de testes, todas repetem
export function stepAfter(track, i) {
  const { length } = track.steps;
  if (i + 1 < length) return i + 1;
  return track.once && !devSong() ? length : (track.loop ?? 0);
}

function changeTrack(ac, track, from) {
  if (channel) {
    const old = channel;
    old.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    setTimeout(() => old.disconnect(), 1500);
  }
  current = track;
  channel = ac.createGain();
  channel.gain.value = track.gain;
  channel.connect(master);
  synth = createSynth(ac, channel);
  next = from;
  nextTime = ac.currentTime + 0.3;
}

function tick() {
  // o navegador só libera som depois do primeiro clique ou tecla
  if (!wanted() || !navigator.userActivation?.hasBeenActive) {
    if (master) master.gain.setTargetAtTime(0, audioContext().currentTime, 0.04);
    nextTime = 0;
    return;
  }
  const ac = audioContext();
  if (ac.state !== "running") return void ac.resume();
  if (!master) {
    master = ac.createGain();
    master.gain.value = 0;
    const limiter = ac.createDynamicsCompressor();
    master.connect(limiter).connect(ac.destination);
  }
  const track = chooseTrack();
  if (track !== current) changeTrack(ac, track, startFrom);
  startFrom = 0;
  const quiet = S.screen === "game" && S.phase === "pause" && performance.now() > trying;
  master.gain.setTargetAtTime(loudness(volume) * (quiet ? QUIET : 1), ac.currentTime, 0.08);
  // a que toca uma vez só espera a pausa acabar, para não gastar o final dela sem ninguém jogando
  if (quiet && current.once) return void (nextTime = 0);
  if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.06;
  // agenda um pouco à frente, para a música não falhar quando o jogo está ocupado
  while (nextTime < ac.currentTime + 0.25 && next < current.steps.length) {
    const step = 60 / tempo() / 4;
    const late = next % 2 ? current.swing * step : 0; // balanço: os passos ímpares atrasam um pouco
    for (const e of current.steps[next]) synth(e, nextTime + late, step);
    next = stepAfter(current, next); // cada música pode voltar para depois da introdução dela
    nextTime += step;
  }
}

// Em que ponto da música estamos, em passos da partitura: para os cenários acompanharem as notas.
// Sem som, a partitura anda pelo relógio.
function position(seconds) {
  const track = chooseTrack();
  const step = 15 / (track.bpm ?? (S.level === "extremo" ? TEMPO.extreme : TEMPO.match)); // segundos por passo
  const length = track.steps.length;
  const on = current === track && nextTime && wanted();
  const pos = on ? next - (nextTime - audioContext().currentTime) / step : seconds / step;
  return { track, step, pos: ((pos % length) + length) % length };
}
// Tempos (batidas) desde o começo da música
export const beatsAt = (seconds) => position(seconds).pos / 4;
// Última nota tocada por um dos instrumentos: { age: segundos atrás, n: nota }
export function heard(seconds, ...voices) {
  if (current === chooseTrack() && next >= current.steps.length) return { age: 99 }; // já terminou
  const { track, step, pos } = position(seconds);
  const length = track.steps.length;
  for (let back = 0; back < 24; back++) {
    const i = Math.floor(pos) - back;
    const e = track.steps[(i + length) % length].find((v) => voices.includes(v.v));
    if (e) return { age: (pos - i) * step, n: e.n };
  }
  return { age: 99 };
}

// Recomeça a música da tela atual, do passo pedido
export function restartMusic(from = 0) {
  current = null;
  startFrom = from;
  tick();
}

export function startMusic() {
  S.music = load("bb-music", true) !== false;
  const buttons = [$("music-home"), $("music")];
  // aceso só quando a música está mesmo tocando: com o Som desligado, ela também para
  const show = () => {
    for (const b of buttons) b.setAttribute("aria-pressed", S.music && S.sound);
  };
  for (const b of buttons)
    b.onclick = () => {
      if (S.sound) S.music = !S.music;
      else {
        S.music = true;
        $("snd").click();
      }
      save("bb-music", S.music);
      show();
    };
  $("snd").addEventListener("click", show);

  // barra de volume: uma na tela inicial e outra na partida, sempre iguais
  const bars = [$("vol-home"), $("vol")];
  const showVolume = () => {
    for (const b of bars) {
      b.value = volume;
      $(`${b.id}-v`).textContent = `${volume}%`;
    }
  };
  for (const b of bars)
    b.oninput = () => {
      volume = validVolume(Number(b.value));
      trying = performance.now() + 1500;
      save("bb-volume", volume);
      showVolume();
      // quem mexe no volume quer ouvir a música
      if (volume && !(S.music && S.sound)) $("music").click();
    };
  volume = validVolume(load("bb-volume", 100));
  showVolume();
  show();
  setInterval(tick, 60);
  document.addEventListener("visibilitychange", tick);
}
