import type { LucideIcon } from "lucide-react";

import { CardTitle } from "@/components/ui/card";

// Plain section heading shared by Business Directory and Business Verification; colour is kept for warnings and statuses.
export function SectionTitle({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <CardTitle className="flex items-center gap-2">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {children}
    </CardTitle>
  );
}
