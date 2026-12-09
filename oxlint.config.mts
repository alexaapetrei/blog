import { defineConfig } from "oxlint";
import astro from "ultracite/oxlint/astro";
import core from "ultracite/oxlint/core";
import svelte from "ultracite/oxlint/svelte";

export default defineConfig({
  env: core.env,
  extends: [core, svelte, astro],
  ignorePatterns: core.ignorePatterns,
});
