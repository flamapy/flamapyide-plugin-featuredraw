import { fileURLToPath } from "node:url";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vitest/config";

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

// Builds an ES module that takes React from the IDE and
// brings the rest, its styles included.
export default defineConfig({
  // The page at the address of the plugin.
  publicDir: "site",
  define: { "process.env.NODE_ENV": '"production"' },
  esbuild: { jsx: "automatic" },
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          content: ["./src/**/*.tsx"],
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
