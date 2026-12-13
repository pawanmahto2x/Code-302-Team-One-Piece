import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function preloadInterLatinPlugin() {
  return {
    name: "preload-inter-latin",
    enforce: "post",
    transformIndexHtml(html, ctx) {
      const bundle = ctx?.bundle;
      if (!bundle) return html;
      const fontTags = Object.keys(bundle)
        .filter((f) => /inter-latin-(400|500|600|700)-normal-.*\.woff2$/.test(f))
        .sort()
        .map((fileName) => ({
          tag: "link",
          attrs: {
            rel: "preload",
            as: "font",
            type: "font/woff2",
            href: `/${fileName}`,
            crossorigin: "",
          },
          injectTo: "head",
        }));
      return { html, tags: fontTags };
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadInterLatinPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/reports": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
