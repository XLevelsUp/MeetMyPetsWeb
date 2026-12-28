"use client";

import { Camera, ImagePlus, Undo2 } from "lucide-react";
import { useId, useState } from "react";

import { FieldError } from "@/components/register/fields";
import { useObjectUrl } from "@/components/register/live-preview";
import { imageProblem } from "@/lib/register/form-state";
import { mediaUrl } from "@/lib/register/save";
import { cn } from "@/lib/utils";

// One page photo at the shape it has on the page: tap or drop to change it, undo to go back to the saved one.
export function PhotoSlot({ label, path, file, onChange, shape, round = false }: { label: string; path: string | null; file: File | null; onChange: (file: File | null) => void; shape: string; round?: boolean }) {
  const id = useId();
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const src = useObjectUrl(file) ?? mediaUrl(path);

  function pick(next: File | undefined) {
    if (!next) return;
    const p = imageProblem(next);
    setProblem(p);
    if (!p) onChange(next);
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <p className="text-[15px] font-semibold text-ink">{label}</p>
        {file ? (
          <button type="button" onClick={() => onChange(null)} aria-label={`Undo ${label.toLowerCase()} change`} className="-my-1.5 inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary-text hover:bg-selected">
            <Undo2 className="size-4" aria-hidden="true" />
            Undo
          </button>
        ) : null}
      </div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          pick(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "group relative isolate flex cursor-pointer items-center justify-center overflow-hidden transition-[scale,box-shadow,background-color] duration-200 active:scale-[0.98] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary-text",
          shape,
          round ? "rounded-full" : "rounded-3xl",
          src ? "bg-surface-subtle ring-1 ring-line" : "border-2 border-dashed border-petspots-text/30 bg-selected/50 hover:bg-selected",
          over && "ring-4 ring-petspots/40",
        )}
      >
        {src ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it */}
            <img src={src} alt="" className="absolute inset-0 -z-10 size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
            <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-[#171c2b]/75 text-sm font-semibold text-white backdrop-blur-md transition-colors group-hover:bg-[#171c2b]", round ? "size-11 justify-center" : "absolute right-3 bottom-3 h-10 px-4")}>
              <Camera className="size-4" aria-hidden="true" />
              {round ? null : "Change"}
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-2 p-2 text-center text-sm font-semibold text-primary-text">
            <ImagePlus className="size-6" aria-hidden="true" />
            {round ? null : over ? "Drop it here" : "Add photo"}
          </span>
        )}
        <input
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={`${src ? "Change" : "Add"} ${label.toLowerCase()}`}
          className="sr-only"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <FieldError id={`${id}-problem`} message={problem ?? undefined} />
    </div>
  );
}
