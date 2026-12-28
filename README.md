# BATE BOLAS

Jogo de pingue-pongue de barrinhas em pixels, feito em JavaScript puro, sem framework.
Modos: **TREINO**, **CAMPANHA**, **DUELO** (mesmo aparelho) e **ONLINE** (por código de sala).

## Rodar

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
npm install
npm run dev            # abre o jogo em modo de desenvolvimento
```

| Comando                | O que faz                                                     |
| ---------------------- | ------------------------------------------------------------- |
| `npm run dev:celular`  | Igual ao `dev`, e mostra o endereço para abrir no celular     |
| `npm test`             | Roda os testes das regras                                     |
| `npm run lint`         | Procura erros no código                                       |
| `npm run format`       | Formata todos os arquivos                                     |
| `npm run build`        | Gera o site em `dist/`                                        |
| `npm run build:single` | Gera um único HTML em `dist-single/`, para mandar para alguém |

O código não abre mais com dois cliques no `index.html`: use `npm run dev` ou o arquivo de `build:single`.

## Organização

```
src/
  config.js        números e textos: dificuldades, oponentes, poderes
  state.js         tudo o que muda durante a partida (objeto S)
  main.js          ponto de entrada
  music.js         escolhe e toca a música (velocidade, troca e barras de volume; VOLUME é o máximo)
  music-score.js   partitura do tema
  music-campaign.js  uma música para cada oponente da campanha e a do campeão
  music-synth.js   instrumentos
  sensitivity.js   sensibilidade do mouse e do dedo
  input.js         teclado, mouse e toque
  online.js        salas, conexão e mensagens entre os aparelhos
  audio.js         sons
  utils.js         funções pequenas de apoio
  game/
    engine.js      passo da partida: bola, rebatida, ponto, fim
    match.js       começar, pausar e continuar
    ai.js          como o computador decide
    powers.js      sortear, pegar e ativar poderes
    seen.js        cenas de vitória já vistas e oponentes já enfrentados
    rules.js       perguntas sobre o estado ("este poder está ativo?")
  ui/
    render.js      desenho da quadra
    screens.js     telas e mensagens
    confirm.js     caixa de confirmação: recomeçar a campanha no JOSÉLIO e sair do DUELO ou do ONLINE
    controls.js    botões
    intro.js       PRESS START, abertura, sons e entrada da música
    logo.js        logo pequena no topo da tela de jogo
    stadium.js     escolhe e anima o cenário atrás da quadra; barra Fundo (opacidade, OPACITY de fábrica)
    title-scene.js desenho da abertura (tempos em T, poses do tenista em POSES)
    finale.js      derrota do último oponente: clarão, explosão da barra e cascata preta (tempos em T)
    champion.js    final da campanha: cena, foto e rosto do jogador
    champion-scene.js  desenho do final (tempos em T)
    champion-menu.js  título, nome e opções do final, com as letras da logo
    scenery.js     cenários: campanha em scenery.js, -museum, -band, -war e -storm; treino, duelo e online em -free
    scenery-kit.js  ferramentas de desenho dos cenários
    power-art.js   desenhos dos poderes, em 16 por 16 pixels
    power-view.js  ficha na quadra, voo e cartões dos poderes ativos
    skin.js        cara da logo nas telas: barras, riscos e a bola que marca a opção
    guide.js, names.js, hud.js, theme.js, art.js, confetti.js
  dev/
    panel.js       painel de testes de poderes e músicas (só no `npm run dev`)
  styles/          CSS; skin.css, com a cara da logo, precisa ser o último
tools/make-font.py  gera a fonte com as letras da logo (`src/assets/bate-bolas.woff2`)
tools/fix-five.py   redesenha o 5 da fonte dos textos pequenos (`src/assets/pixelify-sans.woff2`)
tests/             testes das regras
```

## Receitas

**Mudar a dificuldade:** edite `LEVELS` em `config.js`. O que mais pesa é `ai` (velocidade do computador) e `err` (erro dele).

**Mudar a campanha:** edite `OPPONENTS` em `config.js`. O campo `x` ajusta os números só daquele oponente, e
`again`, os de quem já jogou contra ele (guardado em `bb-met`): no RALÉZITO, a bola e ele ficam mais rápidos.

**Partida em sets:** no TREINO, use o botão **Sets**; no DUELO e no ONLINE, escolha antes da partida, junto com os
poderes. Cada set vai até `GOAL` pontos, e vence quem ganhar `SETS` sets (os dois em `config.js`). Placar e poderes
zeram a cada set (`nextSet`, em `match.js`). A campanha não tem sets, a não ser na luta em fases do
JOSÉLIO.

**Criar um poder:**

1. Descreva o poder em `POWERS` (`config.js`): `n` nome, `s` símbolo, `d` descrição.
2. Coloque a chave em `BASE_POWERS` (7 segundos) ou `EXTREME_POWERS` (vale até o fim).
   Se ele só faz sentido entre duas pessoas, como a Isca, coloque em `powerKinds` (`rules.js`).
   Se é só de um oponente da campanha, como o Apagão e a Ventania, coloque em `powers`, em `OPPONENTS`:
   essa lista fica no lugar da lista da dificuldade. Os de `FIRST_ACT_ONLY` só saem na primeira fase do JOSÉLIO.
3. Aplique o efeito onde ele age, perguntando `isActive("chave", lado)`. Exemplos: tamanho da barra em
   `barHeight` (`rules.js`), velocidade e curva em `hit` (`engine.js`), comandos em `movePaddle` (`input.js`).
4. Escreva um teste em `tests/game.test.js`.

O sorteio, a roleta, as regras na tela e o ONLINE passam a incluir o poder sozinhos.

**Mudar a Bola curva ou a Isca:** edite `CURVE` (intensidade da curva), `DECOY_SLOPE` (quanto a bola falsa se
afasta da verdadeira) e `DECOY_GAP` (onde ela some) em `config.js`.

**Mudar o Apagão, a Barra rachada ou a Ventania:** edite, em `config.js`, `BLACKOUT` (intervalo, clarão e escuro, em
segundos), `CRACK` e `SLIP` (tamanho do buraco e folga para a bola passar), `SPLIT` (de quanto em quanto tempo a barra racha, aviso e duração) e `WIND` (força do vento quanto ele sopra e quanto fica parado). O CSS que esconde a página fica em `.blackout`, no `game.css`.

**Testar poderes:** com `npm run dev`, comece uma partida e aperte **F2** para abrir ou fechar o painel de testes.

**No celular:** rode `npm run dev:celular` e abra no celular o endereço que aparece em `Network` (os dois aparelhos na mesma
rede Wi-Fi). Três toques em menos de 1 segundo na bola do nome BATE BOLAS, com o menu já na tela, abrem e fecham o painel.
Na partida, valem a bola da logo pequena do topo e o placar, que aparece também com o celular deitado. O botão
**Fechar** também fecha.

- Escolha quem recebe (esquerda ou direita) e clique no poder: ele começa na hora. A lista muda com o modo e já inclui
  os poderes novos. O Apagão e a Ventania aparecem na luta do JOSÉLIO, e a Barra rachada, só na fase 1.
- **Poder não acaba** segura o tempo dos poderes de 7 segundos.
- **Sem pontos** saca de novo quando a bola sai, sem mexer no placar.
- **Limpar poderes** tira tudo da quadra. As duas opções acima continuam ligadas, mesmo com o painel fechado.
- No ONLINE, os poderes só funcionam para quem criou a sala.

**Ouvir as músicas:** na seção **Música em loop** do mesmo painel, escolha o tema ou a música de um oponente. Ela toca sem
parar em qualquer tela, mesmo sem partida e com o painel fechado. **Automática** devolve a escolha ao jogo. O tema segue a
velocidade da tela: menu, partida ou extremo.

**Luta em fases:** o JOSÉLIO tem três, com os números em `ACTS` (`config.js`), as regras e as cenas de passagem em
`game/acts.js` e o visual em `ui/acts-view.js`. O jogador só descobre os sets depois da primeira,
que na primeira vez termina numa vitória falsa (`bb-boss`, no
navegador). Na última, `pace` é o tempo médio de cada ponto: mudou a duração da música da queda, mude ele também. No
painel, **Fase 1**, **2** e **3** começam direto em cada uma, e **Vencer fase** mostra a passagem.

**Raio do JOSÉLIO:** nas duas primeiras fases, edite `ZAP` em `config.js` (intervalo, aviso e paralisia, em segundos).
A regra está em `tickZap` (`game/acts.js`) e o desenho em `drawZap` (`ui/acts-view.js`).

**Passivas dos oponentes:** os quatro primeiros têm uma cada, a partir de 3 pontos do jogador e a cada 10 segundos: linha
de pipa, espadas, onda sonora e bombardeio. As regras ficam em `game/passives.js`, o desenho em `ui/passives-view.js` e os
tempos em `PASSIVE`, `KITE`, `SWORDS`, `WAVE` e `BOMBS` (`config.js`). No painel, **Passiva agora** adianta a próxima.

**Passivas contra o JOSÉLIO:** na última fase, a partir de 2 pontos do jogador, cada ponto traz a passiva de um dos
oponentes anteriores contra ele, na ordem da campanha, e os efeitos se acumulam até o fim da fase. Depois do último ponto, o raio dele volta e é o golpe que o
explode (`T.golpe`, em `game/acts.js`). A regra fica em
`game/payback.js` e os números em `PAYBACK` (`config.js`); o desenho é o mesmo das passivas, espelhado. No painel, na
**Fase 3**, **Passiva agora** faz um ponto e mostra a próxima.

**Pular oponentes:** na campanha, o botão **Pular** do painel vale como vitória sobre o oponente que está na tela, a
qualquer momento, e avança o seu progresso. No último, mostra a explosão e a cena do campeão.

**Cenas que não podem ser puladas:** a vitória falsa e a cena de vitória de cada oponente passam inteiras na primeira
vez (`VICTORY_TIME`, em `game/engine.js`). O navegador guarda as já vistas em `bb-seen`; apague para ver de novo como
quem nunca jogou.

**Ver o fim da campanha:** no painel, **Vencer JOSÉLIO** mostra a explosão da barra e a cena do campeão, e **Ver o final
da campanha** vai direto para a cena. Nenhum dos dois muda o seu progresso.

O painel não vai para o site: `main.js` só o carrega em modo de desenvolvimento, e o build apaga esse trecho.

**Mudar regras que afetam o ONLINE:** aumente `NET_VERSION` em `config.js`, para versões diferentes não se conectarem.

## Como o ONLINE funciona

Os navegadores se ligam diretamente com [PeerJS](https://peerjs.com), que usa um servidor público só para achar a sala.
Quem cria a sala controla placar e poderes. Cada aparelho decide as rebatidas da própria barra,
com a curva e a bola falsa, e envia o resultado pronto: o outro aparelho nunca sorteia de novo.
Se a ligação com o servidor de salas cair (no celular, basta sair do navegador para mandar o código), a sala volta
com o mesmo código, e o convidado continua chamando por até 1 minuto.

**Servidor TURN:** algumas redes, principalmente de dados móveis, bloqueiam a ligação direta. Nelas só dá para jogar
com um servidor TURN, que repassa as mensagens. O jogo vem sem nenhum. Para colocar um:

1. Crie uma conta num serviço de TURN que dê usuário e senha fixos (o site não tem servidor próprio para gerar senhas).
2. Preencha `TURN_SERVERS` em `config.js` com o endereço, o usuário e a senha.

Esses dados ficam visíveis para quem abrir o código do site: use uma conta só para o jogo, sem cartão cadastrado.

## Publicar no GitHub Pages

O arquivo `.github/workflows/deploy.yml` testa e publica a cada envio para a branch `main`.
Antes, em **Settings > Pages** do repositório, escolha **GitHub Actions** em _Source_.

## Créditos

- Fonte Pixelify Sans, licença SIL Open Font License 1.1 (`src/assets/pixelify-sans-LICENSE.txt`)
- PeerJS, licença MIT
