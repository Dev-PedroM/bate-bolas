// Monta a página e finge o que o jsdom não tem (canvas, janelas, matchMedia)
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("<script"));
const fake = new Proxy(
  {},
  {
    get: (_, k) =>
      k === "canvas"
        ? { width: 800, height: 500 }
        : k === "measureText"
          ? () => ({ width: 10 })
          : k === "createImageData"
            ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
            : () => {},
    set: () => true,
  },
);
HTMLCanvasElement.prototype.getContext = () => fake;
HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function () {
  this.open = false;
};
window.matchMedia = () => ({ matches: false, addEventListener() {} });
window.scrollTo = () => {};
