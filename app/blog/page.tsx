import Link from "next/link";
import { blog, blogMetadata, blogPosts } from "./posts";

export const metadata = blogMetadata(blog);

export default function BlogPage() {
  return (
    <section className="prose blog">
      <h1>{blog.title}</h1>
      <p className="lead">{blog.description}</p>
      {blogPosts.map((post) => (
        <article key={post.path} className="blog-entry">
          <h2>
            <Link href={post.path}>{post.title}</Link>
          </h2>
          <time className="blog-date" dateTime={post.date}>
            {post.dateLabel}
          </time>
          <p>{post.description}</p>
        </article>
      ))}
    </section>
  );
}
