"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { FieldError } from "@/components/register/fields";
import { imageProblem } from "@/lib/register/form-state";
import { pickedPhoto, rememberPhoto, type RowPhoto } from "@/lib/register/row-photos";
import { mediaUrl } from "@/lib/register/save";

const BUTTON = "inline-flex h-11 cursor-pointer items-center gap-2 rounded-control border bg-surface px-3.5 text-sm font-semibold text-primary-text hover:bg-selected has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary-text";

// One small optional photo inside a service or product row.
export function RowPhotoField({ id, row, onChange, label }: { id: string; row: RowPhoto; onChange: (patch: RowPhoto) => void; label: string }) {
  const [problem, setProblem] = useState<string | null>(null);
  const file = pickedPhoto(row.photoKey);
  const local = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  const shown = local ?? mediaUrl(row.photoPath ?? null);

  // The preview URL holds the file in memory; release it when the photo changes or the row goes away.
  useEffect(() => () => {
    if (local) URL.revokeObjectURL(local);
  }, [local]);

  function pick(next: File | undefined) {
    if (!next) return;
    const p = imageProblem(next);
    setProblem(p);
    if (!p) onChange({ photoKey: rememberPhoto(next) });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink">Photo (optional)</span>
      <div className="flex items-center gap-3">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview or a stored photo; next/image can't optimise blob: URLs.
          <img src={shown} alt="" className="size-14 shrink-0 rounded-sm border bg-surface object-cover" />
        ) : null}
        <label className={BUTTON}>
          <ImagePlus className="size-5" aria-hidden="true" />
          {shown ? "Replace" : "Add photo"}
          <input
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={`${shown ? "Replace" : "Add"} photo for ${label}`}
            aria-describedby={problem ? `${id}-problem` : undefined}
            className="sr-only"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {shown ? (
          <button type="button" onClick={() => onChange({ photoKey: undefined, photoPath: null })} aria-label={`Remove photo for ${label}`} className="flex size-11 items-center justify-center rounded-control text-ink-muted hover:bg-surface hover:text-error">
            <X className="size-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <FieldError id={`${id}-problem`} message={problem ?? undefined} />
    </div>
  );
}
