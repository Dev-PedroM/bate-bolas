// Final da campanha: a cena em primeira pessoa, o flash e a foto do campeão, com o rosto que o jogador escolher.
// O desenho fica em champion-scene.js e a música, em campeao() de music-campaign.js.
import { S } from "../state.js";
import { beep } from "../audio.js";
import { comeBack } from "../game/acts.js";
import { hasSeen } from "../game/seen.js";
import { restartMusic } from "../music.js";
import { CHAMPION_INTRO } from "../music-campaign.js";
import { $, clamp, load, safeNumber, save } from "../utils.js";
import { championView, faceBox, renderChampion, T } from "./champion-scene.js";
import { layoutMenu, paintMenu, resetMenu } from "./champion-menu.js";
import { reducedMotion, throwConfetti } from "./confetti.js";

const FINE = 4; // o rosto usa pixels 4 vezes menores que os da cena, para a pessoa ser reconhecida
const TONES = 12; // tons de cinza do rosto
const PHOTO_MAX = 640; // lado maior da foto guardada, em pixels
const ZOOM = { min: 1, max: 5 };
const CHORUS = CHAMPION_INTRO * 12; // passo da música em que o refrão começa

const canvas = $("final");
const ctx = canvas.getContext("2d");
const small = document.createElement("canvas");
const smallCtx = small.getContext("2d");
const faceCanvas = document.createElement("canvas");
const faceCtx = faceCanvas.getContext("2d", { willReadFrequently: true });

let view, image;
let startedAt = 0;
let lastPaint = 0;
let lastMenu = 0;
let running = false;
let photo = null; // a foto, já carregada
// x e y: ponto da foto que fica no centro do rosto, de 0 a 1; z: aproximação
let face = { x: 0.5, y: 0.45, z: 1.3 };
let faceReady = false; // o rosto em pixels está pronto para este tamanho e enquadramento?

const step = () => $("champ").dataset.step;

function resize() {
  view = championView(innerWidth, innerHeight);
  small.width = view.gw;
  small.height = view.gh;
  canvas.width = view.gw * FINE;
  canvas.height = view.gh * FINE;
  canvas.style.width = `${view.gw * view.cell}px`;
  canvas.style.height = `${view.gh * view.cell}px`;
  image = smallCtx.createImageData(view.gw, view.gh);
  layoutMenu(view, !!photo);
  faceReady = false;
  lastPaint = 0;
}

// Pedaço da foto que aparece no rosto, sem nunca passar da borda
export function cropFace(w, h, { x, y, z }, ratio) {
  const cw = Math.min(w, h * ratio) / z;
  const ch = cw / ratio;
  return { x: clamp(x * w - cw / 2, 0, w - cw), y: clamp(y * h - ch / 2, 0, h - ch), w: cw, h: ch };
}

// Foto em tons de cinza chapados, no formato do rosto
function prepareFace() {
  const { rx, ry } = faceBox(view);
  const w = (faceCanvas.width = Math.round(rx * 2 * FINE));
  const h = (faceCanvas.height = Math.round(ry * 2 * FINE));
  const c = cropFace(photo.width, photo.height, face, w / h);
  faceCtx.drawImage(photo, c.x, c.y, c.w, c.h, 0, 0, w, h);
  const pixels = faceCtx.getImageData(0, 0, w, h);
  const d = pixels.data;
  const inside = (i) =>
    Math.hypot(((i % w) + 0.5) / (w / 2) - 1, (Math.floor(i / w) + 0.5) / (h / 2) - 1) <= 1;
  const gray = Array.from(
    { length: w * h },
    (_, i) => d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11,
  );
  // estica o contraste: fotos escuras ou lavadas ficam legíveis em poucos tons
  const sorted = gray.filter((_, i) => inside(i)).sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.02)];
  const high = Math.max(low + 40, sorted[Math.floor(sorted.length * 0.98)]);
  gray.forEach((v, i) => {
    const k = clamp((v - low) / (high - low), 0, 1);
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 20 + (Math.round(k * (TONES - 1)) / (TONES - 1)) * 225;
    d[i * 4 + 3] = inside(i) ? 255 : 0;
  });
  faceCtx.putImageData(pixels, 0, 0);
  faceReady = true;
}

function paint(t) {
  renderChampion(t, view, reducedMotion.matches);
  const d = image.data;
  view.buf.forEach((v, i) => {
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = clamp(v, 0, 1) * 255;
    d[i * 4 + 3] = 255;
  });
  smallCtx.putImageData(image, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  if (!photo || t < T.foto) return;
  if (!faceReady) prepareFace();
  const { x, y, rx, ry } = faceBox(view);
  ctx.globalAlpha = clamp((t - T.foto) / (T.fim - T.foto), 0, 1);
  ctx.drawImage(faceCanvas, Math.round((x + 0.5 - rx) * FINE), Math.round((y + 0.5 - ry) * FINE));
  ctx.globalAlpha = 1;
}

function frame() {
  if (S.screen !== "champ") {
    running = false;
    return;
  }
  const now = performance.now();
  const t = (now - startedAt) / 1000;
  if (S.fake && t >= T.flash) {
    running = false;
    beep(2200, 0.05); // o clique da câmera
    return comeBack();
  }
  requestAnimationFrame(frame);
  if (step() === "cena" && t >= T.foto) {
    $("champ").dataset.step = "foto";
    beep(2200, 0.05); // o clique da câmera
    throwConfetti(true, S.music);
  }
  const pause = (now - lastMenu) / 1000;
  if (t >= T.menu && pause > 1 / 45) {
    lastMenu = now;
    paintMenu(t - T.menu, Math.min(0.1, pause), reducedMotion.matches);
    $("face-msg").style.opacity = t - T.menu > 0.9 ? 1 : 0;
  }
  if (now - lastPaint < 33) return;
  lastPaint = now;
  paint(t);
}

export function startChampion() {
  $("champ").dataset.step = "cena";
  $("name").textContent = S.heroName || "VOCÊ";
  startedAt = performance.now();
  resetMenu();
  resize(); // também limpa o desenho da vitória anterior

  restartMusic();
  if (!running) {
    running = true;
    requestAnimationFrame(frame);
  }
}

// Um toque ou uma tecla adianta a cena para o flash, e a música para o refrão
function hurry() {
  if (S.fake && !hasSeen(S.rival)) return; // na primeira vez, a vitória falsa passa inteira
  const ms = (T.flash - 0.3) * 1000;
  if (S.screen !== "champ" || step() !== "cena" || performance.now() - startedAt > ms) return;
  startedAt = performance.now() - ms;
  restartMusic(CHORUS);
}
$("champ").addEventListener("pointerdown", hurry);
addEventListener("keydown", (e) => {
  if ([" ", "Enter", "Escape"].includes(e.key) && !e.repeat) hurry();
});
addEventListener("resize", () => S.screen === "champ" && resize());

// ----- Foto do jogador: nunca sai do aparelho -----
const say = (text) => ($("face-msg").textContent = text);

function showFace() {
  if (view) layoutMenu(view, !!photo);
  $("face-zoom").value = face.z * 100;
  canvas.classList.toggle("grab", !!photo);
  say(photo ? "Arraste a foto para ajustar o rosto." : "A foto fica só neste aparelho.");
  faceReady = false;
  lastPaint = 0;
}

const openImage = (src) =>
  new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = fail;
    img.src = src;
  });

const remember = () => save("bb-face", photo && { src: photo.src, ...face });

async function pickPhoto(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const original = await openImage(url);
    // guarda uma cópia pequena, que cabe no armazenamento do navegador
    const k = Math.min(1, PHOTO_MAX / Math.max(original.width, original.height));
    const copy = document.createElement("canvas");
    copy.width = Math.max(1, Math.round(original.width * k));
    copy.height = Math.max(1, Math.round(original.height * k));
    copy.getContext("2d").drawImage(original, 0, 0, copy.width, copy.height);
    photo = await openImage(copy.toDataURL("image/jpeg", 0.85));
    face = { x: 0.5, y: 0.45, z: 1.3 };
    showFace();
    remember();
  } catch (e) {
    say("Não consegui abrir essa foto. Tente uma em JPG ou PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Move a foto dentro do rosto; dx e dy em larguras e alturas do rosto
function moveFace(dx, dy) {
  const { rx, ry } = faceBox(view);
  const c = cropFace(photo.width, photo.height, face, rx / ry);
  face.x = clamp(c.x + c.w / 2 - dx * c.w, c.w / 2, photo.width - c.w / 2) / photo.width;
  face.y = clamp(c.y + c.h / 2 - dy * c.h, c.h / 2, photo.height - c.h / 2) / photo.height;
  faceReady = false;
  lastPaint = 0;
}

$("face-pick").onclick = () => $("face-file").click();
$("face-file").onchange = (e) => {
  pickPhoto(e.target.files[0]);
  e.target.value = ""; // permite escolher a mesma foto de novo
};
$("face-zoom").min = ZOOM.min * 100;
$("face-zoom").max = ZOOM.max * 100;
$("face-zoom").oninput = (e) => {
  face.z = e.target.value / 100;
  moveFace(0, 0);
};
$("face-zoom").onchange = remember;
$("face-off").onclick = () => {
  photo = null;
  showFace();
  remember();
};

let grab = null;
canvas.addEventListener("pointerdown", (e) => {
  if (!photo || step() !== "foto") return;
  grab = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!grab || !photo) return;
  const { rx, ry } = faceBox(view);
  moveFace((e.clientX - grab[0]) / (rx * 2 * view.cell), (e.clientY - grab[1]) / (ry * 2 * view.cell));
  grab = [e.clientX, e.clientY];
});
const drop = () => {
  if (grab) remember();
  grab = null;
};
canvas.addEventListener("pointerup", drop);
canvas.addEventListener("pointercancel", drop);

const saved = load("bb-face", null);
if (typeof saved?.src === "string" && saved.src.startsWith("data:image/"))
  openImage(saved.src).then(
    (img) => {
      photo = img;
      face = {
        x: safeNumber(saved.x, 0, 1, 0.5),
        y: safeNumber(saved.y, 0, 1, 0.45),
        z: safeNumber(saved.z, ZOOM.min, ZOOM.max, 1.3),
      };
      showFace();
    },
    () => {},
  );
showFace();
