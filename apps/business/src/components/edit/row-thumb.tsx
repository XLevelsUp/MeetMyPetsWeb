"use client";

import { PawPrint } from "lucide-react";

import { useObjectUrl } from "@/components/register/live-preview";
import { pickedPhoto, type RowPhoto } from "@/lib/register/row-photos";
import { mediaUrl } from "@/lib/register/save";

// A row's photo, newly picked or saved; a quiet paw when it has none.
export function RowThumb({ row, className }: { row: RowPhoto; className: string }) {
  const src = useObjectUrl(pickedPhoto(row.photoKey) ?? null) ?? mediaUrl(row.photoPath ?? null);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it
    return <img src={src} alt="" className={`shrink-0 object-cover ${className}`} />;
  }
  return (
    <span className={`flex shrink-0 items-center justify-center bg-[#eef0ff] text-petspots ${className}`}>
      <PawPrint className="size-4" />
    </span>
  );
}
