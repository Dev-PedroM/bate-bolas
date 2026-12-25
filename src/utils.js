import { NAME_MAX, OPPONENTS } from "./config.js";

export const $ = (i) => document.getElementById(i);

export const load = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch (e) {
    return d;
  }
};

export const save = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) {}
};

export function validStage(v) {
  return Number.isInteger(v) && v >= 0 && v < OPPONENTS.length ? v : 0;
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());

export const cleanName = (v) =>
  String(v ?? "")
    .trim()
    .slice(0, NAME_MAX);

// Copia para a área de transferência; devolve false se o navegador não deixar.
// O jeito moderno só existe em https e localhost; nos outros endereços, copia de um campo temporário.
// "parent" é onde o campo entra: com uma caixa aberta, só o que está dentro dela pode ser selecionado
export async function copyText(text, parent = document.body) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {}
  const field = document.createElement("textarea"),
    before = document.activeElement;
  field.value = text;
  field.readOnly = true; // não abre o teclado do celular
  field.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  parent.append(field);
  field.focus({ preventScroll: true });
  field.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (e) {}
  field.remove();
  before?.focus({ preventScroll: true });
  return ok;
}

export const safeNumber = (v, a, b, d = 0) => (Number.isFinite(v) ? clamp(v, a, b) : d);

// Par de botões "um ou outro" (Com poderes / Sem poderes): o segundo vale true
export const markPick = (box, on) =>
  [...box.children].forEach((b, i) => b.setAttribute("aria-pressed", !!i === on));

export function onPick(box, change) {
  box.onclick = (e) => {
    const i = [...box.children].indexOf(e.target);
    if (i < 0) return;
    markPick(box, !!i);
    change(!!i);
  };
}
