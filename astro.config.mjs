import cloudflare from "@astrojs/cloudflare";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";
import rehypeExternalLinks from "rehype-external-links";
import remarkGfm from "remark-gfm";
import remarkSmartypants from "remark-smartypants";

import { dracoAssetsPlugin } from "./src/lib/draco-assets-plugin.ts";

export default defineConfig({
  output: "static",
  session: false,
  compressHTML: true,
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "load",
  },
  site: "https://urssur.com",
  integrations: [mdx()],

  fonts: [
    {
      name: "Fraunces",
      cssVariable: "--font-display",
      provider: fontProviders.fontsource(),
      weights: [500, 600, 700],
      styles: ["normal", "italic"],
      subsets: ["latin"],
      fallbacks: ["Georgia", "serif"],
    },
    {
      name: "Inter",
      cssVariable: "--font-sans",
      provider: fontProviders.fontsource(),
      weights: [400, 500, 600, 700],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["system-ui", "sans-serif"],
    },
    {
      name: "JetBrains Mono",
      cssVariable: "--font-mono",
      provider: fontProviders.fontsource(),
      weights: [400, 500, 600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-monospace", "monospace"],
    },
  ],

  markdown: {
    processor: unified({
      remarkPlugins: [remarkGfm, remarkSmartypants],
      rehypePlugins: [
        [
          rehypeExternalLinks,
          { target: "_blank", rel: ["noopener", "noreferrer"] },
        ],
      ],
    }),
    shikiConfig: {
      themes: {
        light: "github-light-default",
        dark: "github-dark-default",
      },
      defaultColor: false,
    },
  },

  vite: {
    plugins: [tailwindcss(), dracoAssetsPlugin()],
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: "three",
                    test: /node_modules[\\/]three[\\/]/u,
                  },
                ],
              },
            },
          },
        },
      },
    },
  },

  adapter: cloudflare({ imageService: "passthrough" }),
});
