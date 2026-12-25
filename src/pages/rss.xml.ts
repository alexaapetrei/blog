import rss from "@astrojs/rss";
import type { APIContext } from "astro";

import { getPublishedPosts } from "../lib/posts.ts";

export const GET = async (context: APIContext) => {
  const posts = await getPublishedPosts();
  return await rss({
    title: "UrsSur",
    description:
      "Web software projects and AI ticket workflow notes by Alexandru Apetrei.",
    site: context.site ?? "https://urssur.com",
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.publishDate,
      description: post.data.description,
      link: `/blog/${post.id}/`,
    })),
    customData: "<language>en-us</language>",
  });
};
