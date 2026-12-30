# Repository Instructions: urssur-blog (`blog`)

## Stack and Surfaces

- Personal site and essays for `urssur.com`, built with Astro 7, MDX, Tailwind v4 (`@tailwindcss/vite`), Three.js (`src/lib/cub/` 3D UrsSur bear and space scenes), and Cloudflare Workers (`@astrojs/cloudflare` v15 adapter, `@cloudflare/vite-plugin`, and `cf` CLI).

## Architecture and Runtime Traps

- **Assets-only Worker (`wrangler.json`, `cloudflare.config.ts`, `astro.config.mjs`):** Keep only the static `ASSETS` binding (`session: false` and `imageService: "passthrough"` keep unused KV Sessions and Images bindings out). Read `docs/API-FACTS.md` and `docs/cloudflare-cli-migration.md` before changing adapter options.
- **Astro 7 Content Layer:** Load posts through `defineCollection` + `glob()` from `astro/loaders` in `src/content.config.ts` and query with `getCollection("blog")` / `render(post)` from `astro:content` (never removed `Astro.glob()`).
- **3D WebGL discipline:** Guard Three.js `renderer.setSize` and `setPixelRatio` so they run only when canvas pixel dimensions change (prevents iOS Safari buffer flashes), never tier quality via `navigator.hardwareConcurrency`, and never call `forceContextLoss()` on shared canvases (do not copy legacy unguarded calls in `src/lib/cub/`).
- **Derived bear assets:** Keep 3D GLB skin swaps and 2D fallback/icon assets in `public/` synchronized when promoting mascot updates from `~/specialists/3d`.
- **No unapproved remote deploys:** Never run `cf deploy` or `npm run deploy` unless Alex asks; validate builds locally with `npm run build && npx cf deploy --dry-run --prebuilt`.

## Verification Commands

- In a fresh worktree, run `npx astro sync` once before type or lint checks so `.astro` types exist.
- Dev server: `npm run dev` (default port `4321`).
- Full gate before commit or push: `npm run check`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.
