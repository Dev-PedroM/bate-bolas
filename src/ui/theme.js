import { S } from "../state.js";
import { isExtreme } from "../game/rules.js";
import { tintLogo } from "./logo.js";
import { tintStadium } from "./stadium.js";

export const colors = () => {
  const a = isExtreme() ? "#550000" : "#000";
  return S.golden ? [a, "#fff"] : ["#fff", a];
}; // [desenho, fundo]

export const applyTheme = () => {
  const c = document.documentElement.classList;
  c.toggle("ext", isExtreme());
  c.toggle("inv", S.golden);
  tintStadium(colors()[0]);
  tintLogo(colors()[0]);
};
