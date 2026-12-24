import { api } from "./api.js";
import files from "site:files";
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/league") {
      const reply = (data) =>
        Response.json(data, { headers: { "Cache-Control": "no-store" } });
      if (
        request.method !== "POST" ||
        !request.headers.get("Content-Type")?.startsWith("application/json")
      )
        return new Response("JSON POST required", { status: 400 });
      if (Number(request.headers.get("Content-Length")) > 4096)
        return reply({ error: "Request too large." });
      const text = await request.text();
      if (text.length > 4096) return reply({ error: "Request too large." });
      let msg;
      try {
        msg = JSON.parse(text);
      } catch {
        return reply({ error: "Invalid JSON." });
      }
      return reply(await api(env.DB, msg));
    }
    if (path === "/health") return Response.json({ ok: true });
    const asset = files[path === "/" ? "/index.html" : path];
    if (!Array.isArray(asset))
      return new Response("Not found", { status: 404 });
    const [mime, body] = asset;
    return new Response(
      request.method === "HEAD"
        ? null
        : Uint8Array.from(atob(body), (c) => c.charCodeAt(0)),
      {
        headers: {
          "Content-Type": mime,
          "Cache-Control": path.startsWith("/assets/")
            ? "public,max-age=31536000,immutable"
            : "no-cache",
          "Referrer-Policy": "no-referrer",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  },
};
