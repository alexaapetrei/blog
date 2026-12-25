import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "blog",
    compatibilityDate: "2026-02-14",
    compatibilityFlags: ["nodejs_compat"],
  },
});
