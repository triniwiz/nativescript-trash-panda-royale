/**
 * The game's Colyseus server (upstream's src/app.config.ts), on its own: `npm run server`.
 * Upstream runs it inside Vite's dev server; the NativeScript app only needs the rooms.
 *
 * PORT sets the port (2567). The app connects to SERVER_URL in src/config.ts.
 */
import { listen } from "@colyseus/tools";
import server from "../src/app.config.ts";

listen(server, Number(process.env.PORT ?? 2567)).catch((e) => {
  console.error(e);
  process.exit(1);
});
