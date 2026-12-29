"use client";

import { ImageUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";
import { uploadBlogImage } from "@/hooks/use-blogs";
import { SESSION_EXPIRED_MESSAGE } from "@/lib/api-contract";
import { IMAGE_UPLOAD } from "@/lib/blog-contract";

const f = copy.blogs.editor.fields;

/**
 * Upload / replace / remove one image. The file goes to the RBAC-gated upload
 * route — the browser never holds a storage credential — and the field stores
 * only the resulting public URL.
 */
// `fit="contain"` previews the whole image, for pages that show it uncropped; the blog crops, so it keeps "cover".
// `recommended` shows the standard size and warns (never blocks) when the upload's shape differs from it.
export function ImageField({
  id,
  value,
  onChange,
  fit = "cover",
  aspectClass = "aspect-[3/2]",
  recommended,
}: {
  id: string;
  value: string | null;
  onChange: (url: string | null) => void;
  fit?: "cover" | "contain";
  aspectClass?: string;
  recommended?: { width: number; height: number; ratio: string };
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const viewOnly = useViewOnly();
  const [error, setError] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ src: string; width: number; height: number } | null>(null);
  const measured = natural && natural.src === value ? natural : null;
  const offShape =
    recommended && measured
      ? Math.abs(measured.width / measured.height - recommended.width / recommended.height) > 0.03
      : false;
  const tooSmall = recommended && measured ? measured.width < recommended.width * 0.6 : false;

  async function handle(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > IMAGE_UPLOAD.maxBytes) {
      setError("Images must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      onChange(await uploadBlogImage(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin preview of an arbitrary stored URL; next/image would need every host allowlisted.
        <img
          src={value}
          alt=""
          onLoad={(event) =>
            setNatural({
              src: value,
              width: event.currentTarget.naturalWidth,
              height: event.currentTarget.naturalHeight,
            })
          }
          className={`${aspectClass} w-full rounded-md border ${fit === "contain" ? "bg-muted/40 object-contain" : "object-cover"}`}
        />
      ) : (
        <div
          className={`flex ${aspectClass} w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground`}
        >
          <ImageUp className="size-4" aria-hidden="true" />
          {recommended ? (
            <span>
              Recommended {recommended.width} × {recommended.height} ({recommended.ratio})
            </span>
          ) : (
            f.imageRules
          )}
        </div>
      )}
      {recommended && measured ? (
        <p className={`text-xs ${offShape || tooSmall ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>
          This photo is {measured.width} × {measured.height}.{" "}
          {offShape
            ? `Recommended ${recommended.width} × ${recommended.height} (${recommended.ratio}) — it will show whole, with a soft background filling the gap.`
            : tooSmall
              ? `It may look blurry; recommended ${recommended.width} × ${recommended.height}.`
              : "Matches the recommended shape."}
        </p>
      ) : null}
      <div className={viewOnly ? "hidden" : "flex flex-wrap gap-2"}>
        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => input.current?.click()}>
          {uploading ? f.uploading : value ? f.replace : f.upload}
        </Button>
        {value ? (
          <Button type="button" variant="ghost" size="sm" disabled={uploading} onClick={() => onChange(null)}>
            <Trash2 className="mr-1 size-3.5" aria-hidden="true" />
            {f.remove}
          </Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
          {/* Opens in a new tab so the unsaved article is not lost to the navigation. */}
          {error === SESSION_EXPIRED_MESSAGE ? (
            <>
              {" "}
              <a href="/login" target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
                Open sign-in
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      <input
        id={id}
        ref={input}
        type="file"
        accept={IMAGE_UPLOAD.types.join(",")}
        className="hidden"
        onChange={(event) => void handle(event.target.files?.[0])}
      />
    </div>
  );
}
