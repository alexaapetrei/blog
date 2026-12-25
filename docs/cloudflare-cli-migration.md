# Astro 7 and Cloudflare CLI migration

Migrated from Astro 5 to Astro 7.4.14 on 2026-12-10. `cf@1.0.0 migrate --force` completed with exit 0. The earlier Astro 7 prerequisite is resolved.

## Changes

- Updated Astro, MDX and Svelte integrations together. Replaced removed `Astro.glob()` calls with typed `import.meta.glob()` calls. Post URLs and date ordering stay the same.
- Kept the remark/rehype plugins through `@astrojs/markdown-remark` and `unified()`, plus the former HTML whitespace behavior with `compressHTML: true`.
- Enabled `nodejs_compat` for the existing reading-time package during Cloudflare prerendering. The Worker stays named `blog`, with compatibility date `2026-02-14`.
- `cf migrate` selected Cloudflare adapter `15.0.0-beta.6` and Vite plugin 2. The adapter is pinned because it is a preview release. Read [API facts](API-FACTS.md) before changing its options.
- Disabled unused sessions and image transformation. The deployment has only the ASSETS binding and needs no new KV or Images resources.
- Added a lockfile, supported Node engines, Astro type checking and the required Ultracite 8 core/Astro/Svelte presets. Generated `.astro`, `.wrangler`, and `.cloudflare` files are ignored; the old tracked `.astro` cache was removed.
- Updated the static Docker output path to Cloudflare Build Output. The container image itself has not been built in this session.

## Commands

Use Node `^22.23.4 || ^24.22.0 || ^26.12.0` and `npm ci`.

- Develop: `npm run dev`, or `npx cf dev`.
- Check types: `npm run check`.
- Check formatting/lint: `npm run lint`.
- Build: `npm run build`, or `npx cf build`.
- Validate deployment without uploading: `npx cf deploy --dry-run --prebuilt` after building.

The static site is under `.cloudflare/output/v1/workers/default/assets`. When this branch lands, Cloudflare Git should run `npm run build` and deploy with `npx cf deploy --prebuilt`. This session has not pushed or deployed the branch or changed remote build settings.

## Validation

- `npm run check`: exit 0, no errors/warnings/hints.
- `cf build`: exit 0; all four routes rendered.
- `cf deploy --dry-run --prebuilt`: exit 0, assets-only deployment.
- Built HTML inspection: exit 0; checked route output, metadata, referenced bundles, blog/post links, Markdown content and image, reading time, external-link target/rel, and absence of KV/Images bindings.
- `ultracite doctor`: exit 0, 9 checks passed.
- The first dev probe used port 4190, which Undici rejected with `bad port`. The same config returned HTTP 200 on all four routes on Astro's normal port 4321 (probe exit 0). No dependency patch or app workaround was retained.
- `vp check`: exit 1; this Astro repo does not use Vite Plus and retains existing formatting differences.
- `vp test`: exit 1 because the repo has no test files; no unit-suite pass is claimed.
- `npm run lint`: exit 1. Existing filename conventions, Svelte reactive labels, inline theme-script style and formatting differ from the new presets. No rules were disabled and unrelated source files were left as they were.

## Sources

[Astro 6 migration](https://docs.astro.build/en/guides/upgrade-to/v6/), [Astro 7 migration](https://docs.astro.build/en/guides/upgrade-to/v7/), [Cloudflare migration](https://developers.cloudflare.com/cf/wrangler/migrate/).
