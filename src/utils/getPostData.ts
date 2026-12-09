import type { MarkdownInstance } from "astro";
import readingTime from "reading-time";

export interface PostFrontmatter {
  title: string;
  description: string;
  publishDate: string;
}

export default function getPostData(post: MarkdownInstance<PostFrontmatter>) {
  return {
    slug: post.file.split("/").pop()?.split(".")[0] ?? "",
    readingTime: readingTime(post.rawContent()).text,
  };
}
