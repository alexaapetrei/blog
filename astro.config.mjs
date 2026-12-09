import cloudflare from "@astrojs/cloudflare";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import svelte from "@astrojs/svelte";
import { defineConfig } from "astro/config";
import rehypeExternalLinks from "rehype-external-links";
import remarkGfm from "remark-gfm";
import remarkSmartypants from "remark-smartypants";

export default defineConfig({
  output: "static",
  session: false,
  compressHTML: true,
  site: "https://urssur.com",
  integrations: [mdx(), svelte()],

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
      theme: "nord",
    },
  },

  adapter: cloudflare({ imageService: "passthrough" }),
});
