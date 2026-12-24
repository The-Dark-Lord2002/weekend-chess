import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  build: { outDir: "dist/client" },
  server: {
    port: Number(process.env.PORT) || 5173,
    proxy: { "/api": "http://127.0.0.1:3000" },
  },
});
