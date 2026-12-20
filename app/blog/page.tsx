import Link from "next/link";
import { blog, blogMetadata, mcpPost } from "./posts";

export const metadata = blogMetadata(blog);

export default function BlogPage() {
  return (
    <section className="prose blog">
      <h1>{blog.title}</h1>
      <p className="lead">{blog.description}</p>
      <article className="blog-entry">
        <time className="mono blog-date" dateTime={mcpPost.date}>
          {mcpPost.dateLabel}
        </time>
        <h2>
          <Link href={mcpPost.path}>{mcpPost.title}</Link>
        </h2>
        <p>{mcpPost.description}</p>
      </article>
    </section>
  );
}
