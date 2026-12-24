import { createApp } from "./app.js";
const { server } = createApp({
  file: process.env.DB_PATH,
  origin: process.env.CLIENT_ORIGIN,
});
const port = Number(process.env.PORT || 3000);
server.listen(port, "0.0.0.0", () =>
  console.log("Weekend Chess listening on port " + port),
);
