import Image from "next/image";

import { site } from "@/config/business";
import { cn } from "@/lib/utils";

// Spots wordmark beside the MeetMyPets heart mark, with a quiet "by MeetMyPets" for the family link.
export function Logo({ className, withFamily = true }: { className?: string; withFamily?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image src="/brand-mark.png" alt="" aria-hidden="true" width={144} height={144} priority className="size-9 shrink-0" />
      <span className="flex flex-col leading-none">
        <span className="font-heading text-xl font-semibold tracking-tight text-ink">{site.name}</span>
        {withFamily ? <span className="mt-0.5 text-[11px] font-semibold text-ink-muted">{site.family}</span> : null}
      </span>
    </span>
  );
}
