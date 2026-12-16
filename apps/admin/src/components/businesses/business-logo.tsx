import { Store } from "lucide-react";

import { cn } from "@/lib/utils";

// The business's logo, or a store icon when it has none.
export function BusinessLogo({ url, name, className }: { url: string | null; name: string | null; className?: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- public Supabase storage image; next/image would need remotePatterns per project
    return <img src={url} alt={name ?? ""} className={cn("size-9 shrink-0 rounded-lg border border-border/80 bg-muted object-cover", className)} />;
  }
  return (
    <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted text-muted-foreground", className)}>
      <Store className="size-4" aria-hidden="true" />
    </div>
  );
}
