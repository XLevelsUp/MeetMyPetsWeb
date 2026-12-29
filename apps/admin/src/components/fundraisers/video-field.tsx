"use client";

import { Film, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { copy } from "@/config/admin";
import { uploadFundraiserVideo } from "@/hooks/use-fundraisers";
import { VIDEO_UPLOAD } from "@/lib/fundraiser-contract";

const m = copy.fundraisers.editor.media;

// Upload / replace / remove the campaign video; the file goes straight to storage through a signed link.
export function VideoField({ id, value, onChange }: { id: string; value: string | null; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const viewOnly = useViewOnly();
  const [error, setError] = useState<string | null>(null);

  async function handle(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!(VIDEO_UPLOAD.types as readonly string[]).includes(file.type)) {
      setError("Upload an MP4 or WebM video.");
      return;
    }
    if (file.size > VIDEO_UPLOAD.maxBytes) {
      setError(`This video is ${(file.size / 1024 / 1024).toFixed(1)} MB. Videos must be 20 MB or smaller.`);
      return;
    }
    setProgress(0);
    try {
      onChange(await uploadFundraiserVideo(file, setProgress));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setProgress(null);
      if (input.current) input.current.value = "";
    }
  }

  const uploading = progress !== null;

  return (
    <div className="flex flex-col gap-2">
      {value ? (
        <video src={value} controls playsInline preload="metadata" className="aspect-video w-full rounded-md border bg-black object-contain" />
      ) : (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground">
          <Film className="size-4" aria-hidden="true" />
          <span>{m.videoEmpty}</span>
          <span className="text-xs">{m.videoRules}</span>
        </div>
      )}
      {uploading ? (
        <div className="flex flex-col gap-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">{m.uploadingVideo.replace("{pct}", String(progress))}</span>
        </div>
      ) : null}
      <div className={viewOnly ? "hidden" : "flex flex-wrap gap-2"}>
        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => input.current?.click()}>
          {value ? m.replaceVideo : m.uploadVideo}
        </Button>
        {value ? (
          <Button type="button" variant="ghost" size="sm" disabled={uploading} onClick={() => onChange(null)}>
            <Trash2 className="mr-1 size-3.5" aria-hidden="true" />
            {m.removeVideo}
          </Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      <input
        id={id}
        ref={input}
        type="file"
        accept={VIDEO_UPLOAD.types.join(",")}
        className="hidden"
        onChange={(event) => void handle(event.target.files?.[0])}
      />
    </div>
  );
}
