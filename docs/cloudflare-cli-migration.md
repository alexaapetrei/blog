# Cloudflare CLI migration blocker

Checked with `cf@1.0.0` on 2026-12-10. `cf migrate` ran and exited 1:

```text
cf only supports Astro 7 or later, but this project uses Astro "5.18.2".
Please update Astro and try again, or continue using Wrangler if you are not ready to upgrade.
```

The manifest allows Astro `^5.1.6`; the installed version resolved to `5.18.2`. The command wrote a partial `cloudflare.config.ts` before failing. That file and the temporary dependency changes were removed, leaving the current deployment setup intact.

Upgrade Astro and its integrations to compatible releases, verify the site, then rerun `cf migrate`. Treat that framework upgrade as a separate change. The [official migration guide](https://developers.cloudflare.com/cf/wrangler/migrate/) describes the command and its manual follow-ups.
