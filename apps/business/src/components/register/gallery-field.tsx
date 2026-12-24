"use client";

import { ImagePlus, Play, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { FieldError } from "@/components/register/fields";
import { galleryProblem, GALLERY_VIDEO_TYPES, type GalleryPhoto } from "@/lib/register/form-state";
import { LIMITS } from "@/lib/register/options";
import { isVideo, pickedPhoto, rememberPhoto } from "@/lib/register/row-photos";
import { mediaUrl } from "@/lib/register/save";

function Tile({ photo, index, onRemove }: { photo: GalleryPhoto; index: number; onRemove: () => void }) {
  const file = pickedPhoto(photo.photoKey);
  const local = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  const src = local ?? mediaUrl(photo.photoPath ?? null);
  // A picked file has a blob: address with no file ending, so its type decides; a saved one is told apart by its ending.
  const video = file ? file.type.startsWith("video/") : isVideo(src);
  const rejected = photo.status === "rejected";

  useEffect(() => () => {
    if (local) URL.revokeObjectURL(local);
  }, [local]);

  return (
    <li className="relative aspect-[4/5] overflow-hidden rounded-2xl border bg-surface-subtle">
      {src && video ? (
        <>
          <video src={src} muted playsInline preload="metadata" aria-label={`Gallery video ${index + 1}`} className={`size-full object-cover ${rejected ? "opacity-40 grayscale" : ""}`} />
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
            <Play className="size-3" aria-hidden="true" />
            Video
          </span>
        </>
      ) : src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a picked file or a stored photo; next/image can't optimise blob: URLs.
        <img src={src} alt={`Gallery photo ${index + 1}`} className={`size-full object-cover ${rejected ? "opacity-40 grayscale" : ""}`} />
      ) : null}
      {rejected ? <span className="absolute inset-x-2 bottom-2 rounded-full bg-error px-2 py-1 text-center text-xs font-bold text-white">Not shown: rejected</span> : null}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove gallery photo ${index + 1}`}
        className="absolute top-1.5 right-1.5 flex size-10 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm hover:text-error focus-visible:outline-2 focus-visible:outline-primary-text"
      >
        <X className="size-5" aria-hidden="true" />
      </button>
    </li>
  );
}

// Up to the plan's limit of photos, shared with the app's gallery; new ones upload when the step is saved.
export function GalleryField({ id, photos, onChange }: { id: string; photos: GalleryPhoto[]; onChange: (photos: GalleryPhoto[]) => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  const left = LIMITS.galleryMax - photos.length;

  function add(list: FileList | null) {
    if (!list) return;
    const files = [...list];
    const bad = files.map(galleryProblem).find(Boolean) ?? null;
    const good = files.filter((f) => !galleryProblem(f)).slice(0, Math.max(left, 0));
    const extra = files.filter((f) => !galleryProblem(f)).length - good.length;
    setProblem(bad ?? (extra > 0 ? `Only ${LIMITS.galleryMax} photos fit. The rest weren't added.` : null));
    if (good.length > 0) onChange([...photos, ...good.map((f) => ({ photoKey: rememberPhoto(f) }))]);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-ink-muted" aria-live="polite">
        {photos.length} of {LIMITS.galleryMax}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {photos.map((photo, i) => (
          <Tile key={photo.id ?? photo.photoKey ?? i} photo={photo} index={i} onRemove={() => onChange(photos.filter((_, j) => j !== i))} />
        ))}
        {left > 0 ? (
          <li className="aspect-[4/5]">
            <label className="flex size-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-petspots-text/35 bg-selected/60 p-3 text-center transition-colors hover:border-petspots-text hover:bg-selected has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary-text">
              <span className="flex size-11 items-center justify-center rounded-full bg-surface text-primary-text shadow-[0_8px_18px_-10px_rgb(33_39_56/0.5)]">
                <ImagePlus className="size-5" aria-hidden="true" />
              </span>
              <span className="text-[15px] font-semibold text-ink">Add photos or videos</span>
              <span className="text-xs text-ink-muted">Photos up to 10 MB · videos up to 50 MB</span>
              <input
                id={id}
                type="file"
                multiple
                accept={`image/jpeg,image/png,image/webp,${GALLERY_VIDEO_TYPES.join(",")}`}
                aria-describedby={problem ? `${id}-problem` : undefined}
                className="sr-only"
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </li>
        ) : null}
      </ul>
      <FieldError id={`${id}-problem`} message={problem ?? undefined} />
    </div>
  );
}
