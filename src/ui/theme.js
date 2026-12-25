import { S } from "../state.js";
import { isExtreme } from "../game/rules.js";
import { tintLogo } from "./logo.js";
import { tintStadium } from "./stadium.js";

// [desenho, fundo]; os mesmos fundos estão em base.css
export const colors = () => ["#fff", S.golden ? "#b8860b" : isExtreme() ? "#550000" : "#000"];

export const applyTheme = () => {
  const c = document.documentElement.classList;
  c.toggle("ext", isExtreme());
  c.toggle("gold", S.golden);
  tintStadium(colors()[0]);
  tintLogo(colors()[0]);
};
