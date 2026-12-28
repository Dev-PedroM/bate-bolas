export const W = 800;

export const H = 500;

export const BALL_R = 7;

export const PADDLE_X = 24;

export const PADDLE_W = 12;

export const GOAL = 7;

export const SETS = 2; // sets para vencer a partida, com a opção Sets ligada

// ball: velocidade inicial, acc: ganho por rebatida, max: teto; ai: velocidade da barra do computador
// err: erro de previsão, wait: tempo de reação, me/pc: altura das barras, aim: quanto mira longe de você
// orb: chance de o computador mirar na bolinha de poder
export const LEVELS = {
  facil: {
    n: "Fácil",
    ball: 340,
    acc: 1.04,
    max: 640,
    ai: 260,
    err: 34,
    wait: 0.25,
    me: 112,
    pc: 80,
    aim: 0,
    orb: 0.25,
  },
  medio: {
    n: "Médio",
    ball: 420,
    acc: 1.05,
    max: 860,
    ai: 400,
    err: 26,
    wait: 0.15,
    me: 96,
    pc: 85,
    aim: 0.35,
    orb: 0.45,
  },
  dificil: {
    n: "Difícil",
    ball: 660,
    acc: 1.08,
    max: 1700,
    ai: 620,
    err: 19,
    wait: 0.08,
    me: 84,
    pc: 90,
    aim: 0.65,
    orb: 0.6,
  },
  extremo: {
    n: "Extremo",
    ball: 660,
    acc: 1.08,
    max: 1700,
    ai: 1150,
    err: 11,
    wait: 0,
    me: 62,
    pc: 112,
    aim: 0.9,
    orb: 0,
  },
};

// Campanha: cada oponente usa uma dificuldade; "x" ajusta o estilo dele e "m" é a música, em music-campaign.js.
// "powers", se houver, é a lista de poderes só daquele oponente, no lugar da lista da dificuldade.
// "again", se houver, são os ajustes a mais para quem já jogou contra ele até o fim, ganhando ou perdendo.
// Nos quatro primeiros, "pc" é igual à barra do jogador naquela dificuldade; as três fases do JOSÉLIO têm as delas (ACTS)
export const OPPONENTS = [
  {
    n: "RALÉZITO",
    m: "ralezito",
    lv: "medio",
    d: "O Coração da ralé",
    x: { pc: LEVELS.medio.me },
    // a campanha recomeça nele: a bola fica mais rápida, para não ser lento de novo. O resto acompanha, a cerca de um
    // terço do caminho entre o Médio e o Difícil
    again: { ball: 530, acc: 1.06, max: 1000, ai: 470, err: 24, wait: 0.13, aim: 0.45 },
    passive: "pipa",
  },
  {
    n: "SRTA. BALARUFFAS",
    m: "balaruffas",
    lv: "dificil",
    d: "Indo para E MÃ SSACHUSSETS",
    x: { pc: LEVELS.dificil.me, aim: 0.85 },
    passive: "espadas",
  },
  {
    n: "CLASH",
    m: "praieiro",
    lv: "dificil",
    d: "É assim que a banda toca!",
    x: { pc: LEVELS.dificil.me, ai: 540 },
    passive: "onda",
  },
  {
    n: "KAISER",
    m: "negao",
    lv: "dificil",
    d: "Traumas de guerra...",
    x: { pc: LEVELS.dificil.me, ai: 800, aim: 0.8 },
    passive: "bombas",
  },
  {
    n: "JOSÉLIO",
    m: "joselio",
    lv: "extremo",
    d: "Boa Sorte.",
    acts: true,
    powers: ["miragem", "some", "apagao", "ventania", "rachada"],
  },
];

// Passivas dos quatro primeiros oponentes (game/passives.js): com quantos pontos do jogador começam e de quanto em
// quanto tempo voltam. Tempos em segundos
export const PASSIVE = { from: 3, every: 10 };
// RALÉZITO: quanto a linha da pipa fica esticada depois da rebatida, antes de estourar
export const KITE = { fuse: 1.1 };
// SRTA. BALARUFFAS: aviso, tempo com as espadas para fora, vão (em barras) e velocidade da barra atingida
export const SWORDS = { warn: 2, out: 1.3, gap: 2, speed: 380 };
// CLASH: aviso, duração, altura da faixa (parte da quadra; na largura, ela toma o campo do jogador) e quantos pixels a
// barra atingida treme para cada lado
export const WAVE = { warn: 1, on: 2, height: 0.25, tremor: 9 };
// KAISER: aviso antes da primeira bomba, espaço entre elas e quantos pixels a bomba pode raspar sem ferir
export const BOMBS = { warn: 1, gap: 0.42, slack: 26 };

// Última fase do JOSÉLIO (game/payback.js): as passivas acima voltam contra ele, uma por ponto, a partir de "from" pontos
// do jogador. Em segundos: aviso das espadas e espera entre o golpe e o saque. "slow" é quanto sobra da velocidade dele
// depois das espadas
export const PAYBACK = { from: 2, swords: 1.3, rest: 0.4, slow: 0.5 };

// As três fases do JOSÉLIO (game/acts.js). "m" é a música e "x", o que muda na dificuldade dele.
// 1: barras iguais. 2: a do jogador cai pela metade. 3: ele está vencido, lento, e não pontua mais.
// Na última, "pace" é o tempo médio de cada ponto, em segundos: os sete, mais a entrada e o
// golpe final, acabam poucos segundos depois da música.
// slow, tired e fresh são a velocidade normal, a mínima e a máxima da barra dele (antes, 1150); rush é
// quanto ela ganha por segundo de adianto dos pontos em relação à música, para compensar os ferimentos
export const ACTS = [
  { m: "joselio-sombra", x: { me: 112, pc: 112 } },
  { m: "joselio", x: { me: 56, pc: 112 } },
  {
    m: "joselio-queda",
    x: { me: 56, pc: 112, ball: 420, acc: 1.03, max: 580, err: 24, wait: 0.2 },
    pace: 11,
    slow: 130,
    tired: 8,
    fresh: 500,
    rush: 60,
  },
];

// Raio do JOSÉLIO, em segundos: nas duas primeiras fases, de quanto em quanto tempo ele cai, quanto a linha pisca antes
// (mirando onde o jogador estava) e quanto a barra atingida fica parada
export const ZAP = { every: 15, warn: 1.2, stun: 1 };

// Mapas do DUELO e do ONLINE: cada chave é um cenário de ui/scenery.js
export const MAPS = {
  arena: "Arena",
  treino: "Quadra",
  ralezito: "Rua",
  balaruffas: "Museu",
  praieiro: "Show",
  negao: "Batalha",
  joselio: "Tempestade",
};

// Poderes: duração, raio da bolinha, tempo que a bolinha fica na quadra
export const POWER_TIME = 7;

export const ORB_RADIUS = 22.5;

export const ORB_LIFE = 15;

export const POWERS = {
  forca: { n: "Super força", s: "F", d: "As rebatidas de quem pegou saem 60% mais rápidas." },
  barra: { n: "Barra gigante", s: "B", d: "A barra de quem pegou dobra de tamanho." },
  prev: { n: "Previsão", s: "P", d: "Uma linha tracejada mostra para onde a bola vai." },
  dobro: { n: "Ponto x2", s: "x2", d: "Cada ponto vale 2 para os dois lados." },
  curva: { n: "Bola curva", s: "C", d: "As rebatidas de quem pegou fazem curva no caminho." },
  roleta: { n: "Roleta", s: "?", d: "Gira e sorteia um dos poderes acima." },
  miragem: {
    n: "Barra miragem",
    s: "BM",
    d: "A barra de quem pegou triplica enquanto a bola está no campo do adversário e volta ao normal quando ela entra no seu.",
  },
  turbo: { n: "Bola turbo", s: "T", d: "A bola fica 15% mais rápida para os dois lados." },
  some: { n: "Barra fantasma", s: "BF", d: "A barra do adversário some por 2 segundos a cada 10." },
  apagao: {
    n: "Apagão",
    s: "AP",
    d: "Atrapalha quem pegou: a cada 10 segundos cai um raio, e tudo se apaga por 1,5 segundo. Só dá para ver a bola e a sua barra.",
  },
  ventania: {
    n: "Ventania",
    s: "V",
    d: "Atrapalha quem pegou: o vento empurra a bola para cima ou para baixo quando ela vem na sua direção. Ele sopra por 5 segundos, para por 5 e volta para o outro lado.",
  },
  rachada: {
    n: "Barra rachada",
    s: "BR",
    d: "Atrapalha quem pegou: a cada 10 segundos, a barra racha e fica 4 segundos com um buraco no meio, por onde a bola passa.",
  },
  invert: {
    n: "Inverter rival",
    s: "IR",
    d: "Os comandos do adversário ficam invertidos: subir vira descer e descer vira subir.",
  },
  isca: {
    n: "Isca",
    s: "IS",
    d: "Quando quem pegou rebate, sai também uma bola falsa. Ela não vale ponto e some antes de chegar ao adversário.",
  },
  golden: {
    n: "Golden point",
    s: "GP",
    d: "Raríssimo: cada ficha tem 1% de chance de ser esta. A tela fica dourada e quem fizer o próximo ponto vence a partida, seja qual for o placar.",
  },
  mortal: {
    n: "Ponto mortal",
    s: "!",
    d: "Se o adversário fizer o próximo ponto, a partida acaba e quem pegou perde. Se quem pegou pontuar, os pontos passam a valer 2 para os dois lados.",
  },
};

export const BASE_POWERS = ["forca", "barra", "prev", "dobro", "curva"];

// Modo extremo: poderes próprios, sorteados na roleta, valem até o fim da partida
export const GOLDEN_CHANCE = 0.01; // chance de uma bolinha ser o golden point

export const EXTREME_POWERS = ["miragem", "turbo", "some", "mortal"];

export const EXTREME_MAX = 3;

export const TURBO = 1.15;

// Apagão, em segundos: de quanto em quanto tempo cai o raio, quanto ele brilha e quanto dura o escuro que vem depois
export const BLACKOUT = { every: 10, flash: 0.45, dark: 1.5 };

// Barra rachada: tamanho do buraco, o mínimo para a bola (14 de lado) caber.
// SLIP: quanto o centro dela pode estar fora do meio e ainda passar, raspando nas pontas
export const CRACK = 16;
export const SLIP = 4;

// E o ritmo dela, em segundos: de quanto em quanto tempo racha, quanto dura a rachadura de aviso e quanto fica aberta
export const SPLIT = { every: 10, warn: 1, open: 4 };

// Poderes que só saem na primeira fase da luta em fases: na segunda, a barra já está pela metade
export const FIRST_ACT_ONLY = ["rachada"];

// Ventania. push: força do vento, na mesma medida de CURVE (0.35 desvia uns 110 px ao cruzar a quadra).
// blow e calm, em segundos: quanto ele sopra para um lado e quanto fica parado antes de soprar para o outro
export const WIND = { push: 0.35, blow: 5, calm: 5 };

// Bola curva: intensidade. O desvio é o mesmo em qualquer velocidade: com 0.5, até uns 160 px ao cruzar a quadra
export const CURVE = 0.5;

// Inclinação máxima (vy / vx) de uma bola com curva, para ela não ficar quase vertical
export const CURVE_MAX_SLOPE = 1.75;

// Isca: diferença de inclinação (vy / vx) para a bola de verdade e distância da barra do rival em que ela some
export const DECOY_SLOPE = 1;

export const DECOY_GAP = 120;

export const SHARED_POWERS = ["dobro", "turbo"];

// power: poder temporário (w = quem pegou, 0 esquerda e 1 direita); perm: poderes permanentes do extremo {t,w}
export const TICK = 0.8; // duração de cada número da contagem 3, 2, 1

// Nomes digitados pelos jogadores (até 15 caracteres)
export const NAME_MAX = 15;

export const NET_VERSION = 5;

// ONLINE: servidores que ajudam os dois aparelhos a se acharem.
// Os STUN bastam quando a rede permite ligação direta. Em redes que bloqueiam (comum em dados móveis), só um TURN
// resolve: ele repassa as mensagens. Os que vêm com o PeerJS saíram do ar; veja no README como colocar um seu.
export const STUN_SERVERS = ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"];

// Exemplo: { urls: "turn:endereco:3478", username: "usuario", credential: "senha" }
export const TURN_SERVERS = [];
