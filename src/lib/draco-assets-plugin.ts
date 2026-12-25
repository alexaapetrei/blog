import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { Plugin } from "vite";

const DRACO_DIR = fileURLToPath(
  new URL(
    "../../node_modules/three/examples/jsm/libs/draco/gltf",
    import.meta.url
  )
);

const DRACO_ASSETS: Readonly<Record<string, string>> = {
  "draco_decoder.js": "application/javascript; charset=utf-8",
  "draco_wasm_wrapper.js": "application/javascript; charset=utf-8",
  "draco_decoder.wasm": "application/wasm",
};

export const dracoAssetsPlugin = (): Plugin => ({
  name: "draco-assets",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const pathname = (req.url ?? "").split("?")[0] ?? "";
      if (!pathname.startsWith("/draco/")) {
        next();
        return;
      }
      const name = pathname.slice("/draco/".length);
      const mime = DRACO_ASSETS[name];
      if (mime === undefined) {
        next();
        return;
      }
      const send = async () => {
        try {
          const bytes = await readFile(path.join(DRACO_DIR, name));
          res.setHeader("Content-Type", mime);
          res.end(bytes);
        } catch {
          res.statusCode = 404;
          res.end();
        }
      };
      void send();
    });
  },
  async generateBundle() {
    if (this.environment.name !== "client") {
      return;
    }
    const assets = await Promise.all(
      Object.keys(DRACO_ASSETS).map(async (name) => ({
        fileName: `draco/${name}`,
        source: await readFile(path.join(DRACO_DIR, name)),
      }))
    );
    for (const asset of assets) {
      this.emitFile({
        type: "asset",
        fileName: asset.fileName,
        source: asset.source,
      });
    }
  },
});
