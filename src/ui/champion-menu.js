// Lado direito da foto do campeão: título, nome e opções com as letras, a sombra e os riscos da logo.
// Tudo é desenhado num canvas; os botões ficam transparentes por cima, para clique, teclado e leitor de tela.
import { $, clamp } from "../utils.js";
import { brush, hash, textWidth } from "./letters.js";
import { drawBall } from "./title-scene.js";

// cor do nome do campeão e da sombra dele
const NAME_COLOR = { ink: "#b8860b", shade: "#5c4305" };
const canvas = $("champ-ui");
const c = canvas.getContext("2d");
const { rect, word, stripe, bar } = brush(c);
let uw, uh, u; // largura, altura e tamanho do pixel da grade
let view;
let L = {}; // posição de cada item, na grade
let hasPhoto = false;
// Refaz as posições: chamada quando a janela ou a foto mudam
export function layoutMenu(newView, photo) {
  view = newView;
  hasPhoto = photo;
  // a interface usa meio pixel da cena: grade alinhada com a do estádio
  // e encolhe um pouco quando a tela é estreita, para caber tudo
  const heroEnd = view.portrait ? 0 : (view.hero.x + 45) * view.cell;
  u = Math.min(view.cell / 2, (innerWidth - heroEnd) / 242);
  uw = Math.ceil(innerWidth / u);
  uh = Math.ceil(innerHeight / u);
  const cv = canvas;
  cv.width = uw;
  cv.height = uh;
  cv.style.width = uw * u + "px";
  cv.style.height = uh * u + "px";
  const tall = view.portrait,
    hx = heroEnd / u,
    k2 = view.cell / u;
  const left = tall ? 10 : hx + 10,
    right = uw - 6,
    w = right - left;
  const name = $("name").textContent;
  const head = "THE WINNER IS...";
  let hs = textWidth(head, 2) + 6 <= w ? 2 : 1;
  let ns = 4;
  while (ns > 1 && textWidth(name, ns) + ns * 3 > w - (ns > 2 ? 10 : 0)) ns--;
  if (hs === 2 && ns > 3) ns = 3;
  const row = tall ? 25 : 27,
    H = 7 * hs + 7 + 7 * ns + 14 + row + 14 + row + 6 + row;
  const top = tall ? Math.ceil(view.hero.y * k2) + 9 : Math.max(8, Math.round((uh - H) / 2) - 2);
  let y = top;
  L = { wall: hx, step: k2, left, right, w, tall, hs, ns, name, head, row };
  L.head_ = { x: left + (tall ? 0 : 12), y };
  y += 7 * hs + 7 + (/[\u0300-\u036f]/.test(name.normalize("NFD")) ? ns * 2 : 0);
  L.name_ = { x: Math.max(left, right - textWidth(name, ns) - ns * 3 - (tall ? 4 : 10)), y };
  y += 7 * ns + (tall ? 11 : 16);
  L.again = { x: left + 26, y, h: row };
  y += row + (tall ? 5 : 8);
  L.face = { x: left + 26, y, h: row };
  y += row;
  L.note = { x: left + 40, y };
  y += tall ? 12 : 13;
  L.menu = { x: left + 26, y, h: row };
  const put = (id, x, yy, ww, h) =>
    Object.assign($(id).style, {
      left: x * u + "px",
      top: yy * u + "px",
      width: ww * u + "px",
      height: h * u + "px",
    });
  put("c-again", left, L.again.y - 2, uw - left, row + 4);
  const fw = hasPhoto ? textWidth("TROCAR FOTO", 1) + 44 : uw - left;
  put("face-pick", left, L.face.y, fw, row);
  L.zoom = { x: left + fw + 6, y: L.face.y, h: row, w: Math.max(40, w - fw - textWidth("TIRAR", 1) - 30) };
  put("face-zoom", L.zoom.x, L.face.y, L.zoom.w, row);
  L.off = { x: L.zoom.x + L.zoom.w + 8, y: L.face.y, h: row };
  put("face-off", L.off.x, L.face.y, uw - L.off.x, row);
  put("c-home", left, L.menu.y, uw - left, row);
  const n = $("face-msg");
  n.style.left = L.note.x * u + "px";
  n.style.top = (L.note.y - 1) * u + "px";
  n.style.fontSize = clamp(8 * u, 13, 24) + "px";
  $("face-zoom").hidden = $("face-off").hidden = !photo;
  $("face-pick").textContent = photo ? "Trocar foto" : "Colocar meu rosto";
}

// ----- Desenho -----
let active = "c-again",
  ballY = null;
const glow = {}; // quanto cada item está "ligado", de 0 a 1
const slide = (t, at, d = 0.42) => {
  const k = clamp((t - at) / d, 0, 1);
  return 1 - (1 - (1 - k) ** 3 * (1 - k * 1.4));
};
function item(id, label, p, t, at, big, dt) {
  const on = active === id,
    g = (glow[id] = clamp((glow[id] ?? 0) + (on ? dt : -dt) * 7, 0, 1));
  const off = slide(t, at) * (uw - p.x + 40),
    s = big ? 2 : 1;
  const lw = textWidth(label, s),
    x = p.x + off + g * 5,
    ty = p.y + Math.floor((p.h - 7 * s) / 2);
  const end = id === "face-off" || (id === "face-pick" && hasPhoto) ? lw + 13 : uw - x + 12;
  if (g > 0.02) bar(x, p.y + 2, end * g, p.h - 5, 1, t, p.y, id === "face-off" ? 0 : g);
  else if (id !== "face-off") {
    // parado: riscos curtos da logo antes e depois da palavra
    const m = p.y + (p.h >> 1);
    const b = Math.sin(t * 2 + p.y) * 2;
    stripe(x - 12 + b, m - 4, 13, 2);
    stripe(x - 6 - b, m + 1, 8, 2);
    if (!hasPhoto || id !== "face-pick") {
      const r = x + 8 + lw + 9;
      stripe(r + 4, m - 5, uw - r, 2);
      stripe(r + 2 + b, m, (uw - r) * 0.55, 2);
      stripe(r - b, m + 5, (uw - r) * 0.3, 2);
    }
  }
  word(label, x + 8, ty, s, g > 0.5 ? { ink: 0, shade: 0.62, edge: false } : {});
  return { on, x, y: p.y + (p.h >> 1) };
}
// Desenha a interface; t são os segundos desde a entrada. calm: sem os riscos que passam correndo
export function paintMenu(t, dt, calm) {
  c.clearRect(0, 0, uw, uh);
  // sombra em riscos inclinados, no lugar do retângulo
  if (!L.tall) {
    const k0 = 1 - slide(t, 0, 0.5);
    for (let y = 0; y < uh; y += 4) {
      const n = y / 4,
        base = L.left - 14 + (uh - y) / 3 - uh / 6;
      const len = hash(n * 3.1) ** 2 * 46 + Math.sin(t * (1 + hash(n) * 2.2) + n) * 5;
      const wall = L.wall - (y > uh * 0.52 ? 0 : 9 * L.step); // nunca cobre o braço nem a bola
      const x = uw - (uw - Math.max(wall + hash(n) * 7, Math.max(base, L.left - 20) - len)) * k0;
      rect(x, y, uw - x, 4, 0);
      if (!calm && hash(n + 40) > 0.93) {
        const q = (t * (60 + hash(n) * 90) + hash(n) * 900) % (uw * 1.6);
        if (uw - q > x + 6) rect(uw - q, y + 1, 26, 1, 0.3);
      } // riscos passando
    }
  } else rect(0, Math.ceil((view.hero.y + 2) * L.step), uw, uh, 0);
  // THE WINNER IS... entra pela direita, com os riscos até a borda
  const a = slide(t, 0.12) * (uw + 40),
    h = L.head_,
    hw = textWidth(L.head, L.hs),
    wob = Math.sin(t * 3);
  const sx0 = h.x + a + hw + 9;
  stripe(sx0 + 3, h.y + 1, uw - sx0 + a, 2);
  stripe(sx0 + 1 + wob, h.y + 6, (uw - sx0) * 0.7, 2);
  stripe(sx0 - 1 - wob, h.y + 11, (uw - sx0) * 0.42, 2);
  word(L.head, h.x + a, h.y, L.hs);
  // o nome entra pela esquerda, com os riscos vindo de trás
  const b = slide(t, 0.26) * -(L.name_.x + 260),
    n = L.name_,
    nh = 7 * L.ns,
    edgeL = L.tall ? -4 : L.left - 34;
  [
    [0.18, 1],
    [0.45, 0.62],
    [0.72, 0.34],
  ].forEach(([k, l], i) => {
    const e = n.x + b + Math.floor((nh * (1 - k)) / 3) - 6,
      w = (n.x - edgeL - 4) * l + 6 + Math.sin(t * 4 + i * 2) * 3;
    if (n.x - edgeL > 14) stripe(e - w, n.y + Math.round(nh * k), w, L.ns > 2 ? 3 : 2);
  });
  word(L.name, n.x + b, n.y, L.ns, NAME_COLOR);
  // itens
  const items = [
    item("c-again", "JOGAR DE NOVO", L.again, t, 0.45, textWidth("JOGAR DE NOVO", 2) + 44 < uw - L.left, dt),
    item("face-pick", hasPhoto ? "TROCAR FOTO" : "COLOCAR MEU ROSTO", L.face, t, 0.55, false, dt),
    item("c-home", "MENU", L.menu, t, 0.65, false, dt),
  ];
  if (hasPhoto) {
    items.push(item("face-off", "TIRAR", L.off, t, 0, false, dt));
    const z = L.zoom,
      k = ($("face-zoom").value - 100) / 400,
      m = z.y + (z.h >> 1) + 4,
      px = z.x + 7 + k * (z.w - 14);
    stripe(z.x + 4, m - 1, z.w - 8, 2, 0.45);
    stripe(z.x + 4, m - 1, px - z.x - 4, 2);
    word("ZOOM", z.x + 2, z.y + 1, 1, { shade: 0, ink: active === "face-zoom" ? 1 : 0.6 });
    ball(px, m, active === "face-zoom" ? 7 : 5.5, k * 12);
  }
  // a bola marca a opção escolhida e pula de uma para a outra
  const cur = items.find((i) => i.on);
  if (cur && active !== "face-off") {
    ballY = ballY === null ? cur.y : ballY + (cur.y - ballY) * Math.min(1, dt * 16);
    const x = cur.x - 14 + (L.tall ? 2 : 0);
    if (t > 0.8) ball(x, ballY, 8, t * 5);
  }
}
function ball(x, y, r, spin) {
  drawBall((a, b, v) => rect(a, b, 1, 1, v), Math.round(x) + 0.5, Math.round(y) + 0.5, r, spin);
}

// a opção sob o mouse, o dedo ou o foco do teclado é a que a bola marca
for (const id of ["c-again", "face-pick", "c-home", "face-off", "face-zoom"])
  for (const type of ["pointerenter", "focus", "pointerdown"])
    $(id).addEventListener(type, () => (active = id));

export function resetMenu() {
  active = "c-again";
  ballY = null;
}
