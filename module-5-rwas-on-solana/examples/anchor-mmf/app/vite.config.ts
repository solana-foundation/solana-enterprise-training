import { execFile } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * Dev-server endpoint behind the console's "Reset fund" button. It runs
 * `bootstrap --reset`, which replaces the fund on the localnet and rewrites
 * public/localnet.json; the page then reloads. The custom header keeps other
 * sites from triggering it with a plain cross-origin POST.
 */
function resetFund(): Plugin {
  let running = false;
  return {
    name: "mmf-reset-fund",
    configureServer(server) {
      server.middlewares.use("/__reset", (req, res) => {
        const reply = (status: number, body: { ok: boolean; log: string }) => {
          res.statusCode = status;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(body));
        };
        if (req.method !== "POST" || req.headers["x-mmf-console"] !== "reset") return reply(405, { ok: false, log: "Not allowed" });
        if (running) return reply(409, { ok: false, log: "A reset is already running" });
        running = true;
        execFile(resolve(here, "node_modules/.bin/tsx"), ["scripts/bootstrap.ts", "--reset"], { cwd: here }, (err, stdout, stderr) => {
          running = false;
          reply(err ? 500 : 200, { ok: !err, log: (err ? stderr || stdout || err.message : stdout).trim() });
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), resetFund()],
  // Anchor checks `process.env.ANCHOR_BROWSER` to pick its browser code path.
  define: { "process.env.ANCHOR_BROWSER": JSON.stringify("1") },
  server: {
    port: 5173,
    // The IDLs and generated types are read straight from ../target, so the
    // console always matches the last `anchor build`.
    fs: { allow: [".."] },
  },
});
