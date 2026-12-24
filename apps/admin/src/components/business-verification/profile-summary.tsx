"use client";

import { Store } from "lucide-react";

import { hoursByDay, price, safeLink } from "@/components/businesses/business-format";
import { SectionTitle } from "@/components/businesses/section-title";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/config/admin";
import { useBusinessDetail } from "@/hooks/use-businesses";
import { openingText } from "@/lib/opening-schedule";
import { cn } from "@/lib/utils";

const text = copy.businessReview.profile;
const none = copy.dashboard.noData;
const SHOWN = 6;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="text-sm [overflow-wrap:anywhere]">{children || none}</dd>
    </div>
  );
}

// What the public will see, so the reviewer can judge the listing without leaving the review.
export function ProfileSummary({ businessId }: { businessId: string }) {
  const detail = useBusinessDetail(businessId);

  if (detail.isPending) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (detail.isError) return null;
  const b = detail.data;

  const offer = [
    ...b.services.map((s) => ({ name: s.name, value: price(s) })),
    ...b.products.map((p) => ({ name: p.name, value: p.price !== null ? `₹${p.price.toLocaleString("en-IN")}` : "" })),
  ];

  return (
    <Card>
      <CardHeader>
        <SectionTitle icon={Store}>
          {text.title}
        </SectionTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Row label={text.description}>
          {b.description ? <span className="whitespace-pre-line">{b.description}</span> : <span className="text-muted-foreground">{text.noDescription}</span>}
        </Row>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Row label={text.address}>{[b.address, b.pinCode].filter(Boolean).join(" · ")}</Row>
          </div>
          <Row label={text.phone}>{b.phone}</Row>
          <Row label={text.email}>{b.email}</Row>
          {b.website ? (
            <div className="sm:col-span-2">
              <Row label={text.website}>
                {safeLink(b.website) ? (
                  <a href={safeLink(b.website)!} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                    {b.website}
                  </a>
                ) : (
                  b.website
                )}
              </Row>
            </div>
          ) : null}
        </dl>

        {offer.length > 0 || b.productCategories.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">{text.offer}</p>
            {b.productCategories.length > 0 ? <p className="text-sm">{b.productCategories.join(", ")}</p> : null}
            <ul className="flex flex-col divide-y text-sm">
              {offer.slice(0, SHOWN).map((item, i) => (
                <li key={i} className="flex justify-between gap-3 py-1.5">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{item.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{item.value}</span>
                </li>
              ))}
            </ul>
            {offer.length > SHOWN ? <p className="text-xs text-muted-foreground">{text.more.replace("{n}", String(offer.length - SHOWN))}</p> : null}
          </div>
        ) : null}

        {b.hours.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">{text.hours}</p>
            <p className="text-sm font-medium">{openingText(b.openingSchedule, b.hours)}</p>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
              {hoursByDay(b.hours, b.openingSchedule).map(({ day, value, closed }) => (
                <div key={day} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{day.slice(0, 3)}</dt>
                  <dd className={cn("tabular-nums", closed ? "text-rejected-fg" : "text-approved-fg")}>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
