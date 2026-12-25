import { getCollection } from "astro:content";
import type { CollectionEntry } from "astro:content";

export type BlogEntry = CollectionEntry<"blog">;

const WORDS_PER_MINUTE = 220;

export const getPublishedPosts = async (): Promise<BlogEntry[]> => {
  const entries = await getCollection("blog", ({ data }) => !data.draft);
  return entries.toSorted(
    (a, b) => b.data.publishDate.valueOf() - a.data.publishDate.valueOf()
  );
};

export const estimateReadingTime = (body: string | undefined): string => {
  if (body === undefined || body.length === 0) {
    return "1 min read";
  }
  const words = body.trim().split(/\s+/u).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
  return `${minutes} min read`;
};

export const formatPostDate = (date: Date): string =>
  new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
