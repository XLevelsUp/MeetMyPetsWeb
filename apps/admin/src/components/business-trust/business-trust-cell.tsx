import Link from "next/link";

import { TrustStatusBadge } from "@/components/trust/trust-badges";
import { copy } from "@/config/admin";
import { trustStatusFor } from "@/lib/trust-constants";

// A plain number when all is well; a warned or banned business links to its trust review.
export function BusinessTrustCell({ id, score }: { id: string; score: number | null }) {
  const status = trustStatusFor(score);
  if (status === null) return <span className="text-muted-foreground">{copy.dashboard.noData}</span>;
  if (status === "normal") return <span className="text-muted-foreground tabular-nums">{score}</span>;
  return (
    <Link href={`/business-trust?q=${id}`} className="inline-flex flex-col items-start gap-1 rounded-md underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
      <span className="tabular-nums">{score}</span>
      <TrustStatusBadge status={status} />
    </Link>
  );
}
