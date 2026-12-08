import { PawPrint } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

import { docBlocks, isSafeHref, type BlogNode } from "@/lib/blog-content";

// Compact renderer for the fundraiser story: plain lists and small headings, not the blog's roomy layout.
// CMS content is untrusted: node types are mapped explicitly, unknown ones render nothing, links are re-checked.
export function FundraiserStory({ doc }: { doc: unknown }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-ink-soft">
      {docBlocks(doc).map((node, i) => (
        <Block key={i} node={node} />
      ))}
    </div>
  );
}

function Block({ node }: { node: BlogNode }): ReactNode {
  switch (node.type) {
    case "paragraph":
      return (
        <p>
          <Inline nodes={node.content} />
        </p>
      );
    case "heading":
      return (
        <h3 className="flex items-center gap-2 pt-3 font-heading text-base font-bold text-ink first:pt-0 sm:text-lg">
          <PawPrint className="size-4 shrink-0 -rotate-12 text-brand" aria-hidden="true" />
          <span>
            <Inline nodes={node.content} />
          </span>
        </h3>
      );
    case "bulletList":
      // Paw prints for bullets: the one place the story looks like it belongs on a pet site.
      return (
        <ul className="space-y-1.5">
          {(node.content ?? []).map((item, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <PawPrint className="mt-1 size-3.5 shrink-0 text-brand/80" aria-hidden="true" />
              <span className="min-w-0">
                {(item.content ?? []).map((child, j) =>
                  child.type === "paragraph" ? (
                    <Inline key={j} nodes={child.content} />
                  ) : (
                    <div key={j} className="mt-1">
                      <Block node={child} />
                    </div>
                  ),
                )}
              </span>
            </li>
          ))}
        </ul>
      );
    case "orderedList": {
      return (
        <ol className="list-decimal space-y-1 pl-5 marker:font-semibold marker:text-brand">
          {(node.content ?? []).map((item, i) => (
            <li key={i} className="pl-1">
              {(item.content ?? []).map((child, j) =>
                child.type === "paragraph" ? (
                  <Inline key={j} nodes={child.content} />
                ) : (
                  <div key={j} className="mt-1">
                    <Block node={child} />
                  </div>
                ),
              )}
            </li>
          ))}
        </ol>
      );
    }
    case "blockquote":
      return (
        <blockquote className="space-y-2 rounded-r-xl border-l-4 border-brand bg-brand-soft/40 px-4 py-3 text-ink italic">
          {(node.content ?? []).map((child, i) => (
            <Block key={i} node={child} />
          ))}
        </blockquote>
      );
    case "horizontalRule":
      return <hr className="my-4 border-border" />;
    case "image": {
      const src = typeof node.attrs?.src === "string" ? node.attrs.src : "";
      if (!src) return null;
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
      return (
        <Image
          src={src}
          alt={alt}
          width={1200}
          height={800}
          sizes="(min-width: 768px) 640px, 100vw"
          className="h-auto max-h-96 w-full rounded-xl border border-border/70 object-contain"
        />
      );
    }
    default:
      return null;
  }
}

function Inline({ nodes }: { nodes?: BlogNode[] }) {
  return (
    <>
      {(nodes ?? []).map((node, i) => {
        if (node.type === "hardBreak") return <br key={i} />;
        if (node.type !== "text" || !node.text) return null;

        let out: ReactNode = node.text;
        const marks = node.marks ?? [];
        if (marks.some((m) => m.type === "italic")) out = <em>{out}</em>;
        if (marks.some((m) => m.type === "bold")) out = <strong className="font-semibold text-ink">{out}</strong>;

        const link = marks.find((m) => m.type === "link");
        const href = link?.attrs?.href;
        if (link && isSafeHref(href)) {
          const className = "font-medium text-brand-ink underline underline-offset-4 hover:no-underline";
          out =
            href.startsWith("/") || href.startsWith("#") ? (
              <Link href={href} className={className}>
                {out}
              </Link>
            ) : (
              <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
                {out}
              </a>
            );
        }
        return <Fragment key={i}>{out}</Fragment>;
      })}
    </>
  );
}
