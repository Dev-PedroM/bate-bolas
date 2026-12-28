// Estado do jogo: tudo o que muda durante a partida fica neste objeto.
// Lado 0 = esquerda, lado 1 = direita.
import { H, LEVELS, W } from "./config.js";
import { cleanName, load, validStage } from "./utils.js";

export const S = {
  // Onde o jogador está
  screen: "home", // home | game | champ | lost
  mode: "arcade", // arcade (TREINO na tela) | camp | pvp (também usado no ONLINE)
  phase: "menu", // menu | play | pause | end
  playAction: () => {}, // o que o botão principal da quadra faz agora
  leaving: false, // já avisou que sair da campanha conta como derrota

  // Dificuldade
  level: "medio",
  cfg: LEVELS.medio, // números da dificuldade atual (na campanha, com o ajuste do oponente)
  lastLevel: "medio",

  // Barras, bola e placar
  leftY: H / 2,
  rightY: H / 2,
  target: [null, null], // posição pedida pelo mouse ou toque
  score: [0, 0],
  sets: [0, 0], // sets ganhos na partida
  winner: 0, // lado que venceu a última partida
  rally: 0,
  blown: false, // uma barra explodiu no fim da campanha (ui/finale.js), e de que lado
  blownSide: 1,
  lost: null, // derrota na campanha (ui/defeat.js): { name: quem venceu, boss: foi o último oponente }
  // s: velocidade sem poderes, by: quem rebateu por último, f: super força, c: aceleração vertical (bola curva)
  ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, s: 0, by: null, f: false, c: 0 },
  trail: [],
  decoy: null, // bola falsa da isca: { x, y, vx, vy, trail }
  delay: 0, // espera antes do saque
  countdown: 0, // contagem 3, 2, 1
  lastFrame: 0,

  // Fases do último oponente (game/acts.js): a atual (0 = partida sem fases), há quanto tempo, a cena de passagem,
  // se o jogador já viu, nesta campanha, que são três, e os instantes do último raio grande e do último ponto da fase final
  act: 0,
  actTime: 0,
  cut: null,
  known: load("bb-boss", false) === true,
  fake: false, // vitória falsa em andamento: a festa que acaba no flash da foto
  thunderAt: -1e9,
  woundAt: -1e9,
  lastWordAt: -1e9,
  strikeAt: -1e9, // último raio do Apagão
  // Raio do JOSÉLIO: tempo desde o último, onde o próximo vai cair (null fora do aviso), quanto falta de
  // paralisia, e onde e quando caiu o último
  zapTime: 0,
  zapY: null,
  stun: 0,
  zapped: { y: 0, at: -1e9 },
  wall: null, // última batida na parede do jogador: { y, at }

  // Passivas dos oponentes (game/passives.js): a que está em andamento, tempo desde a última, o que ela fez com a barra
  // do jogador ("rachada", "lenta", "trêmula" ou "menor") e quando, os pingos da barra ferida e a última linha de pipa que estourou
  special: null,
  passiveTime: 0,
  hurt: null,
  hurtAt: -1e9,
  blood: [],
  tremor: 0, // quanto a barra trêmula está fora do lugar agora
  burst: null,
  payback: null, // última fase: a passiva que está atingindo o JOSÉLIO e o que ela fez com ele (game/payback.js)

  // Computador
  aiPlan: H / 2,
  aiReact: 0,

  // Poderes. w = lado que pegou
  orb: null, // bolinha na quadra
  orbTimer: 6,
  power: null, // poder temporário ativo
  permanent: {}, // poderes do extremo, que valem até o fim: { chave: { t, w } }
  drawn: [], // poderes do extremo já sorteados na partida
  powerCount: [0, 0],
  golden: false,

  // Online. my = meu lado (0 criou a sala, 1 entrou); ballId numera cada mudança da bola
  net: null,
  ballId: 0,

  // Preferências e dados salvos no navegador
  sound: true,
  records: load("pp-recs", {}) || {},
  // Durante uma partida da campanha fica salvo -1: sair ou recarregar no meio conta como derrota
  stage: validStage(load("bb-camp2", 0)),
  abandoned: load("bb-camp2", 0) === -1,
  heroName: cleanName(load("bb-name", "")),
  duoNames: [0, 1].map((i) => cleanName(load("bb-duo", [])?.[i])),
  noPowers: load("bb-nopow", false) === true,
  // Mapa do DUELO e do ONLINE, em game/maps.js: o que está valendo, a escolha (pode ser o sorteio) e se já se jogou nele
  map: "arena",
  mapPick: "arena",
  mapUsed: false,
  bySets: load("bb-sets", false) === true, // no ONLINE vale a escolha de quem criou a sala (S.net.bySets)
  music: true, // lida em music.js
  rival: null, // música do oponente que está na tela
  musicFrom: Infinity, // instante em que a música pode entrar, definido em ui/intro.js
  sensitivity: 100, // % do mouse e do dedo, lida em sensitivity.js
};
