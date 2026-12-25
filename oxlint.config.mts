import { defineConfig } from "oxlint";
import astro from "ultracite/oxlint/astro";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core, astro],
  options: {
    typeAware: true,
    typeCheck: true,
  },
  ignorePatterns: [...core.ignorePatterns, ".cloudflare/**", "dist/**"],
});
