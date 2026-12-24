# BATE BOLAS

Jogo de pingue-pongue de barrinhas em pixels, feito em JavaScript puro, sem framework.
Modos: **TREINO**, **CAMPANHA**, **PvP** (mesmo aparelho) e **ONLINE** (por código de sala).

## Rodar

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```bash
npm install
npm run dev            # abre o jogo em modo de desenvolvimento
```

| Comando                | O que faz                                                     |
| ---------------------- | ------------------------------------------------------------- |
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
  input.js         teclado, mouse e toque
  online.js        salas, conexão e mensagens entre os aparelhos
  audio.js         sons
  utils.js         funções pequenas de apoio
  game/
    engine.js      passo da partida: bola, rebatida, ponto, fim
    match.js       começar, pausar e continuar
    ai.js          como o computador decide
    powers.js      sortear, pegar e ativar poderes
    rules.js       perguntas sobre o estado ("este poder está ativo?")
  ui/
    render.js      desenho da quadra
    screens.js     telas e mensagens
    controls.js    botões
    guide.js, names.js, hud.js, theme.js, art.js, confetti.js
  styles/          CSS; responsive.css precisa ser o último
tests/             testes das regras
```

## Receitas

**Mudar a dificuldade:** edite `LEVELS` em `config.js`. O que mais pesa é `ai` (velocidade do computador) e `err` (erro dele).

**Mudar a campanha:** edite `OPPONENTS` em `config.js`. O campo `x` ajusta os números só daquele oponente.

**Criar um poder:**

1. Descreva o poder em `POWERS` (`config.js`): `n` nome, `s` símbolo, `d` descrição.
2. Coloque a chave em `BASE_POWERS` (7 segundos) ou `EXTREME_POWERS` (vale até o fim).
3. Aplique o efeito onde ele age, perguntando `isActive("chave", lado)`. Exemplos: tamanho da barra em
   `barHeight` (`rules.js`), velocidade em `hit` (`engine.js`), comandos em `movePaddle` (`input.js`).
4. Escreva um teste em `tests/game.test.js`.

O sorteio, a roleta, as regras na tela e o ONLINE passam a incluir o poder sozinhos.

**Mudar regras que afetam o ONLINE:** aumente `NET_VERSION` em `config.js`, para versões diferentes não se conectarem.

## Como o ONLINE funciona

Os navegadores se ligam diretamente com [PeerJS](https://peerjs.com), que usa um servidor público só para achar a sala.
Quem cria a sala controla placar e poderes. Cada aparelho decide as rebatidas da própria barra.
Em algumas redes a ligação direta falha; a solução é configurar um servidor TURN em `peerOpts` (`online.js`).

## Publicar no GitHub Pages

O arquivo `.github/workflows/deploy.yml` testa e publica a cada envio para a branch `main`.
Antes, em **Settings > Pages** do repositório, escolha **GitHub Actions** em _Source_.

## Créditos

- Fonte Pixelify Sans, licença SIL Open Font License 1.1 (`src/assets/pixelify-sans-LICENSE.txt`)
- PeerJS, licença MIT
