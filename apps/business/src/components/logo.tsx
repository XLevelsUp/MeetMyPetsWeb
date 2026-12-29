import { site } from "@/config/business";
import { cn } from "@/lib/utils";

// PetSpots wordmark beside its mark. The PNG is a mask, so the mark takes any colour: blue, light blue in dark mode, or white on blue.
export function Logo({ className, withFamily = true, onBlue = false, large = false }: { className?: string; withFamily?: boolean; onBlue?: boolean; large?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden="true"
        className={cn("shrink-0 bg-current [mask:url(/petspots-logo.png)_center/contain_no-repeat]", large ? "size-12 lg:size-14" : "size-10", onBlue ? "text-white" : "text-petspots-text")}
      />
      <span className="flex flex-col leading-none">
        <span className={cn("font-heading tracking-tight", large ? "text-2xl font-extrabold lg:text-[28px]" : "text-xl font-semibold", onBlue ? "text-white" : "text-ink")}>{site.name}</span>
        {withFamily ? <span className={cn("mt-0.5 font-semibold", large ? "text-xs lg:text-base" : "text-[11px]", onBlue ? "text-white" : "text-ink-muted")}>{site.family}</span> : null}
      </span>
    </span>
  );
}
