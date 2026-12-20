import { build } from "esbuild";
import { cp, writeFile } from "node:fs/promises";

// Keep the Pages entrypoint outside the existing Workers static asset tree.
await cp("public", "dist", { recursive: true });
await build({
  entryPoints: ["worker.js"],
  outfile: "dist/_worker.js",
  bundle: true,
  format: "esm",
  platform: "neutral",
});
await writeFile(
  "dist/_routes.json",
  JSON.stringify({
    version: 1,
    include: ["/api/*", "/media/*", "/blog/*", "/conditions/*", "/sitemap.xml"],
    exclude: [],
  }),
);

// Expose only the public Git revision for deployment verification.
await writeFile(
  "dist/version.json",
  JSON.stringify({ revision: process.env.CF_PAGES_COMMIT_SHA || "local" }),
);
