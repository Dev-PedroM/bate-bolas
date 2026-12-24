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

export const safeNumber = (v, a, b, d = 0) => (Number.isFinite(v) ? clamp(v, a, b) : d);
