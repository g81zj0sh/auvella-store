import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

/*
 * Replaces the Lovable-managed @lovable.dev/vite-tanstack-config wrapper.
 * That package configures nitro's Cloudflare preset internally with no way
 * to override it, so it's dropped here for a preset we control directly:
 * "cloudflare-module" — the Workers (not Pages) build target, matching the
 * `wrangler.jsonc` Worker deploy at the repo root.
 */
export default defineConfig({
  // v196: a fresh id per build, so the edge HTML cache (src/lib/edgeCache.ts)
  // never serves a page that points at the previous build's asset files.
  define: {
    __AUVELLA_BUILD_ID__: JSON.stringify(Date.now().toString(36)),
  },
  plugins: [
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tailwindcss(),
    tanstackStart({ server: { entry: "server" } }),
    viteReact(),
    nitro({
      preset: "cloudflare-module",
      /*
       * v261: the server as ONE file, all of it loaded before its first visitor.
       * In 107 files, the framework's loaders fetched most of it during the
       * first visits and shared one promise per file. Cloudflare drops the work
       * of a visitor who leaves, so one who left at that moment could break that
       * promise for everyone after them on that server: an error page, or no
       * answer at all. Now nothing is loaded during a visit. Server only: the
       * browser's files are the same. To undo, take rollupConfig out.
       */
      rollupConfig: { output: { inlineDynamicImports: true } },
    }),
  ],
});
