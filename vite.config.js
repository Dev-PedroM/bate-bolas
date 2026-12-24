import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// "npm run build" gera o site em dist/.
// "npm run build:single" gera um único HTML em dist-single/, para mandar para alguém.
export default defineConfig(({ mode }) => {
  const single = mode === "single";
  return {
    base: "./", // funciona em qualquer endereço, inclusive no GitHub Pages
    plugins: single ? [viteSingleFile()] : [],
    build: { outDir: single ? "dist-single" : "dist" },
    test: { environment: "jsdom", setupFiles: "./tests/setup.js" },
  };
});
