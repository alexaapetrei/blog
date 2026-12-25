# Cloudflare adapter API facts

Checked 2026-12-10 against installed source and the npm registry.

- `cf migrate` installs `@astrojs/cloudflare@15.0.0-beta.6` for the Cloudflare Vite plugin 2 API. Keep this preview adapter pinned exactly. The stable adapter 14 uses the older Wrangler configuration path; the beta reads `cloudflare.config.ts` and emits Cloudflare Build Output. See the [cf migration guide](https://developers.cloudflare.com/cf/wrangler/migrate/) and installed `node_modules/@astrojs/cloudflare/dist/index.js`.
- Adapter 15 accepts `imageService`, `sessionKVBindingName`, `imagesBindingName`, and `prerenderEnvironment`; it does not accept `configPath`. Check `node_modules/@astrojs/cloudflare/dist/index.d.ts` before changing adapter options. The [adapter docs](https://docs.astro.build/en/guides/integrations-guide/cloudflare/) currently describe stable 14 and still mention `configPath`.
- The adapter defaults to Cloudflare KV sessions and Cloudflare Images bindings. This static blog uses neither: `session: false` and `imageService: "passthrough"` keep them out of the deployment. [Sessions](https://docs.astro.build/en/guides/sessions/#disabling-sessions), [image services](https://docs.astro.build/en/guides/integrations-guide/cloudflare/#imageservice).
- Astro 7 defaults to Sätteri. `@astrojs/markdown-remark` plus `unified({ remarkPlugins, rehypePlugins })` preserves the existing plugins. `compressHTML: true` preserves the earlier whitespace behavior. [Astro 7 upgrade guide](https://docs.astro.build/en/guides/upgrade-to/v7/).
