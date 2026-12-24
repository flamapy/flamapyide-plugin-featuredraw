import { fileURLToPath } from "node:url";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vitest/config";
import appTailwind from "./featuredraw/tailwind.config";

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

// Builds an ES module that takes React from the IDE and
// brings the rest, its styles included.
export default defineConfig({
  publicDir: false,
  resolve: {
    // One copy, also when featuredraw/ has its own node_modules.
    dedupe: ["@xyflow/react", "jspdf", "react", "react-dom", "zustand"],
    alias: [
      { find: /^\.\/storage$/, replacement: path("./src/storage.ts") },
      { find: "@", replacement: path("./featuredraw/src") },
    ],
  },
  define: { "process.env.NODE_ENV": '"production"' },
  esbuild: { jsx: "automatic" },
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          ...appTailwind,
          content: ["./src/**/*.tsx", "./featuredraw/src/**/*.tsx"],
          // The IDE has its own base styles, and these must not reach the rest of its page.
          corePlugins: { preflight: false },
          important: ".featuredraw",
        }),
      ],
    },
  },
  build: {
    outDir: "dist",
    lib: { entry: path("./src/index.ts"), formats: ["es"], fileName: () => "featuredraw.js" },
    rollupOptions: {
      external: ["react", "react-dom", "react/jsx-runtime"],
      // Not every web server knows that .mjs is JavaScript.
      output: { chunkFileNames: "[name]-[hash].js" },
    },
  },
  preview: { cors: true },
  test: { include: ["src/**/*.test.ts"] },
});
