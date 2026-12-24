import { createApp } from "../server/app.js";
import { spawn } from "node:child_process";
const app = createApp();
app.server.listen(3000, "127.0.0.1");
const vite = spawn("vite", process.argv.slice(2), { stdio: "inherit" });
vite.on("exit", async (code) => {
  await app.close();
  process.exitCode = code || 0;
});
process.on("SIGTERM", () => vite.kill());
