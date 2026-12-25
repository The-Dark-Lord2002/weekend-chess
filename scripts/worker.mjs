import { build } from "esbuild";
import { existsSync, cpSync, readFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".wav": "audio/wav",
};
const files = {};
for (const name of readdirSync("dist/client", { recursive: true })) {
  const mime = types[extname(name)];
  if (mime)
    files["/" + name] = [mime, readFileSync("dist/client/" + name, "base64")];
}
await build({
  entryPoints: ["server/worker.js"],
  format: "esm",
  platform: "browser",
  target: "es2022",
  bundle: true,
  minify: true,
  outfile: "dist/server/index.js",
  plugins: [
    {
      name: "files",
      setup(b) {
        b.onResolve({ filter: /^site:files$/ }, () => ({
          path: "files",
          namespace: "inline",
        }));
        b.onLoad({ filter: /.*/, namespace: "inline" }, () => ({
          contents: JSON.stringify(files),
          loader: "json",
        }));
      },
    },
  ],
});
if (existsSync(".openai/hosting.json")) cpSync(".openai/hosting.json", "dist/.openai/hosting.json");
cpSync("drizzle", "dist/drizzle", { recursive: true });
