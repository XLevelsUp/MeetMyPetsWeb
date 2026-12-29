"use client";

import { PenLine, ArrowLeft, Clock, ExternalLink, FileText, History, MapPin, ShieldCheck, Store, Tag, UserRound } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

import { BusinessTrustDialog } from "@/components/business-trust/business-trust-dialog";
import { OwnerName, ReviewHistory } from "@/components/business-verification/review-pane";
import { hoursByDay, humanize, price, safeLink, stoppedAt } from "@/components/businesses/business-format";
import { BusinessLogo } from "@/components/businesses/business-logo";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { SectionTitle } from "@/components/businesses/section-title";
import { ChangeEmailButton } from "@/components/businesses/change-email-button";
import { CloseBusinessButton } from "@/components/businesses/close-business-button";
import { SuspendButton } from "@/components/businesses/suspend-button";
import { TrustScoreBadge, TrustStatusBadge } from "@/components/trust/trust-badges";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { formatDate } from "@/components/users/users-format";
import { useViewOnly } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/config/admin";
import { useBusinessReview } from "@/hooks/use-business-review";
import { useBusinessDetail } from "@/hooks/use-businesses";
import { withBusinessBack } from "@/lib/back-link";
import { trustStatusFor } from "@/lib/trust-constants";
import { openingText } from "@/lib/opening-schedule";
import { cn } from "@/lib/utils";

const text = copy.businesses;
const t = text.detail;
const none = copy.dashboard.noData;
const REVIEWABLE = new Set(["under_review", "changes_needed", "verified", "suspended"]);

// Only plain hex colours from the database reach a style attribute.
const safeColour = (value: string | null) => (value && /^#[0-9a-f]{3,8}$/i.test(value) ? value : null);

const DOC_TONES: Record<string, string> = {
  pending: "border-waiting/30 bg-waiting-soft text-waiting-fg",
  accepted: "border-approved/30 bg-approved-soft text-approved-fg",
  rejected: "border-rejected/30 bg-rejected-soft text-rejected-fg",
};

// Text grows a step on wide screens, so cards stay readable without crowding phones.
const BODY = "text-sm xl:text-[15px]";
const META = "text-xs md:text-[13px]";

function Field({ label, value, wide = false }: { label: string; value: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "flex flex-col gap-0.5 sm:col-span-2 lg:col-span-3" : "flex flex-col gap-0.5"}>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={cn(BODY, "[overflow-wrap:anywhere]")}>{value || none}</dd>
    </div>
  );
}

function Swatch({ colour }: { colour: string | null }) {
  if (!colour) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-4 rounded border border-border" style={{ backgroundColor: colour }} aria-hidden="true" />
      <span className="font-mono text-xs">{colour}</span>
    </span>
  );
}

function Loading() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-48" />
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-14 rounded-lg" />
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-5 w-36" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function BusinessDetail({ id }: { id: string }) {
  const business = useBusinessDetail(id);
  const reviewQuery = useBusinessReview(id);
  const viewOnly = useViewOnly();

  if (business.isPending) return <Loading />;

  if (business.isError) {
    return (
      <QueryErrorCard message={business.error.message} onRetry={() => business.refetch()}>
        <Button variant="ghost" size="sm" render={<Link href="/businesses" />}>
          {t.back}
        </Button>
      </QueryErrorCard>
    );
  }

  const b = business.data;
  // Review data (closed businesses have none); it adds the legal name, documents and decision history.
  const review = reviewQuery.data ?? null;
  const trust = trustStatusFor(b.trustScore);
  const reviewable = !b.closed && REVIEWABLE.has(b.status ?? "");
  const pageUrl = b.slug && text.pageBase ? `${text.pageBase}/${b.slug}` : null;
  const primary = safeColour(b.primaryColor);
  const secondary = safeColour(b.secondaryColor) ?? primary;
  // Cover photo if they have one, else their two brand colours, else the panel's own primary.
  const banner: CSSProperties = b.coverUrl
    ? { backgroundImage: `url("${encodeURI(b.coverUrl)}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : { backgroundImage: `linear-gradient(135deg, ${primary ?? "var(--primary)"} 0%, ${secondary ?? "var(--primary)"} 100%)` };

  return (
    <div className="flex flex-col gap-6">
      <Button variant="ghost" size="sm" className="w-fit gap-2 px-2" render={<Link href="/businesses" />}>
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t.back}
      </Button>

      <Card className="gap-0 py-0">
        <div className="relative h-24 md:h-32" style={banner}>
          {/* Soft fade at the bottom so the logo sits on the card, not on a hard colour edge. */}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/15" aria-hidden="true" />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 px-4 pb-4 md:px-6">
          <div className="flex min-w-0 items-end gap-4">
            <BusinessLogo url={b.logoUrl} name={b.name} className="-mt-10 size-20 rounded-2xl bg-card shadow-md ring-4 ring-card" />
            <div className="flex min-w-0 flex-col gap-1 pt-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-semibold [overflow-wrap:anywhere]">{b.name || b.id}</h1>
                <BusinessStatusBadge status={b.status} closed={b.closed} />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {b.category ? (
                  <span
                    className="rounded-full px-2 py-0.5 text-xs font-medium"
                    style={primary ? { backgroundColor: `color-mix(in srgb, ${primary} 14%, transparent)`, color: `color-mix(in srgb, ${primary} 75%, var(--foreground))` } : undefined}
                  >
                    {b.category}
                  </span>
                ) : null}
                {b.tagline ? <span>{b.tagline}</span> : null}
                {b.slug ? <span className="font-mono text-xs">/{b.slug}</span> : null}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {reviewable ? (
              <Button variant="outline" size="sm" className="gap-2" render={<Link href={withBusinessBack(`/business-verifications?status=${b.status}&q=${b.id}`, b.id)} />}>
                <ShieldCheck className="size-4" aria-hidden="true" />
                {t.review}
              </Button>
            ) : null}
            {b.owner ? (
              <Button variant="outline" size="sm" className="gap-2" render={<Link href={withBusinessBack(`/users/${b.owner.id}`, b.id)} />}>
                <UserRound className="size-4" aria-hidden="true" />
                {t.ownerAccount}
              </Button>
            ) : null}
            {pageUrl && !b.closed ? (
              <Button variant="outline" size="sm" className="gap-2" render={<a href={pageUrl} target="_blank" rel="noopener noreferrer" />}>
                {t.openPage}
                <ExternalLink className="size-4" aria-hidden="true" />
              </Button>
            ) : null}
            {!b.closed && !viewOnly ? (
              <Button variant="outline" size="sm" className="gap-2" render={<Link href={`/business-copy?id=${b.id}`} />}>
                <PenLine className="size-4" aria-hidden="true" />
                Edit page
              </Button>
            ) : null}
            {!b.closed && !viewOnly ? <SuspendButton businessId={b.id} status={b.status} /> : null}
            {!b.closed && !viewOnly ? <CloseBusinessButton businessId={b.id} name={b.name} status={b.status} /> : null}
          </div>
        </div>
      </Card>

      {b.statusReason && (b.status === "changes_needed" || b.status === "suspended" || b.closed) ? (
        <Card className="border-waiting/40 bg-waiting-soft/40">
          <CardContent className="pt-6">
            <Field label={t.fields.reason} value={b.statusReason} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <SectionTitle icon={Store}>{t.overview}</SectionTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field
              label={t.fields.owner}
              value={b.owner ? <Link href={withBusinessBack(`/users/${b.owner.id}`, b.id)}className="underline-offset-4 hover:underline">{b.owner.displayName || b.owner.email || text.noOwner}</Link> : null}
            />
            <Field label={t.fields.ownerEmail} value={b.owner?.email} />
            {review ? <Field label={t.fields.legalName} value={<OwnerName key={review.id} business={review} />} /> : null}
            <Field label={t.fields.model} value={humanize(b.businessModel)} />
            <Field label={t.fields.categories} value={b.categories.join(", ") || b.category} />
            <Field label={t.fields.petTypes} value={b.servesAllPets ? t.allPets : b.petTypes.join(", ")} />
            <Field label={t.fields.established} value={b.establishedYear ? String(b.establishedYear) : null} />
            <Field
              label={t.fields.colours}
              value={b.primaryColor || b.secondaryColor ? <span className="flex flex-wrap gap-3"><Swatch colour={b.primaryColor} /><Swatch colour={b.secondaryColor} /></span> : null}
            />
            <Field label={t.fields.joined} value={formatDate(b.createdAt)} />
            <Field label={t.fields.updated} value={b.updatedAt ? formatDate(b.updatedAt) : null} />
            {trust && b.trustScore !== null && b.status !== "draft" ? (
              <Field
                label={text.columns.trust}
                value={
                  <span className="flex flex-wrap items-center gap-2">
                    <TrustScoreBadge score={b.trustScore} />
                    <TrustStatusBadge status={trust} />
                    <BusinessTrustDialog id={b.id} name={b.name} />
                  </span>
                }
              />
            ) : null}
            {b.status === "draft" ? <Field label={t.fields.step} value={stoppedAt(b.onboardingStep)} /> : null}
            {b.closedAt ? <Field label={t.fields.closed} value={formatDate(b.closedAt)} /> : null}
          </dl>
          {b.description ? <p className={cn(BODY, "whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]")}>{b.description}</p> : null}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <SectionTitle icon={MapPin}>{t.contact}</SectionTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label={t.fields.email}
                value={
                  <span className="flex flex-col items-start gap-2">
                    <span>{b.email || none}</span>
                    {!b.closed && !viewOnly ? <ChangeEmailButton businessId={b.id} current={b.email} /> : null}
                  </span>
                }
              />
              <Field label={t.fields.phone} value={b.phone} />
              <Field label={t.fields.whatsapp} value={b.whatsapp} />
              <Field
                label={t.fields.website}
                value={safeLink(b.website) ? <a href={safeLink(b.website)!} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">{b.website}</a> : b.website}
              />
              <div className="sm:col-span-2">
                <Field label={t.fields.address} value={b.address ? `${b.address}${b.hideExactAddress ? ` (${t.addressHidden})` : ""}` : null} />
              </div>
              <Field label={t.fields.pinCode} value={b.pinCode} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionTitle icon={Clock}>{t.hours}</SectionTitle>
          </CardHeader>
          <CardContent>
            {b.hours.length === 0 ? (
              <p className={cn(BODY, "text-muted-foreground")}>{t.noHours}</p>
            ) : (
              <>
              <p className="mb-2 px-2 font-medium">{openingText(b.openingSchedule, b.hours)}</p>
              <dl className={cn("flex flex-col divide-y", BODY)}>
                {hoursByDay(b.hours, b.openingSchedule).map(({ day, value, closed, today }) => (
                  <div key={day} className={cn("flex items-center justify-between gap-4 px-2 py-1.5", today && "rounded-md bg-amber-50 font-medium dark:bg-amber-950/30")}>
                    <dt className={today ? "text-foreground" : "text-muted-foreground"}>
                      {day}
                      {today ? (
                        <span className="ml-2 rounded-full bg-amber-200/70 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-800 uppercase dark:bg-amber-900/60 dark:text-amber-200">
                          {t.today}
                        </span>
                      ) : null}
                    </dt>
                    <dd className={cn("text-right tabular-nums", closed ? "text-rejected-fg" : "text-approved-fg")}>{value}</dd>
                  </div>
                ))}
              </dl>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <SectionTitle icon={Tag}>
              {t.offer}
            </SectionTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {b.productCategories.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-xs tracking-wide text-muted-foreground uppercase">{t.productCategories}</p>
                <div className="flex flex-wrap gap-1.5">
                  {b.productCategories.map((name) => (
                    <span key={name} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {b.products.length > 0 ? (
              <div className="flex flex-col gap-1">
                <p className="text-xs tracking-wide text-muted-foreground uppercase">{t.products}</p>
                <ul className="flex flex-col divide-y">
                  {b.products.map((p, i) => (
                    <li key={i} className="flex items-center justify-between gap-4 py-2">
                      <span className={cn(BODY, "min-w-0 font-medium [overflow-wrap:anywhere]")}>{p.name}</span>
                      <span className={cn(BODY, "flex shrink-0 items-center gap-2 tabular-nums text-muted-foreground")}>
                        {p.price !== null ? `₹${p.price.toLocaleString("en-IN")}` : null}
                        <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", p.inStock ? DOC_TONES.accepted : DOC_TONES.rejected)}>
                          {p.inStock ? t.inStock : t.outOfStock}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {b.services.length === 0 ? (
              b.productCategories.length === 0 && b.products.length === 0 ? <p className={cn(BODY, "text-muted-foreground")}>{t.noServices}</p> : null
            ) : (
              <ul className="flex flex-col divide-y">
                {b.services.map((s, i) => (
                  <li key={i} className="flex items-start justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className={cn(BODY, "font-medium [overflow-wrap:anywhere]")}>{s.name}</p>
                      {s.note ? <p className={cn(META, "text-muted-foreground [overflow-wrap:anywhere]")}>{s.note}</p> : null}
                    </div>
                    <span className={cn(BODY, "shrink-0 tabular-nums text-muted-foreground")}>{price(s)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionTitle icon={FileText}>
              {t.documents} ({b.documents.length})
            </SectionTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {b.documents.length === 0 ? (
              <p className={cn(BODY, "text-muted-foreground")}>{t.noDocuments}</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {b.documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5">
                    <span className={cn(BODY, "inline-flex min-w-0 items-center gap-2")}>
                      <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {t.documentTypes[d.type ?? ""] ?? humanize(d.type) ?? none}
                    </span>
                    <span className={cn(META, "flex shrink-0 items-center gap-2 whitespace-nowrap text-muted-foreground")}>
                      <span className={cn("rounded-full border px-2 py-0.5 font-medium", DOC_TONES[d.status ?? ""] ?? "border-border bg-muted text-muted-foreground")}>
                        {t.documentStatuses[d.status ?? ""] ?? humanize(d.status) ?? none}
                      </span>
                      {formatDate(d.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className={cn(META, "text-muted-foreground")}>{t.reviewNote}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <SectionTitle icon={History}>{t.history}</SectionTitle>
          {viewOnly ? null : (
            <Button variant="ghost" size="sm" render={<Link href={`/audit?targetId=${b.id}`} />}>
              {t.viewHistory}
            </Button>
          )}
        </CardHeader>
        {review ? (
          <CardContent>
            <ReviewHistory history={review.history} />
          </CardContent>
        ) : null}
      </Card>
    </div>
  );
}
