"use client";

import { ArrowLeft, ExternalLink, Film, ImageIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ImageField } from "@/components/blogs/image-field";
import { RichTextEditor } from "@/components/blogs/rich-text-editor";
import { FundraiserActionDialog } from "@/components/fundraisers/fundraiser-action-dialog";
import { VideoField } from "@/components/fundraisers/video-field";
import {
  FundraiserStateBadge,
  RaisedBar,
  formatInr,
  percentRaised,
} from "@/components/fundraisers/fundraiser-format";
import { useConfirmLeave, useUnsavedChanges } from "@/components/providers/dialog-provider";
import { uploadBlogImage } from "@/hooks/use-blogs";
import { QueryErrorCard } from "@/components/shared/query-error-card";
import { TimePicker } from "@/components/shared/time-picker";
import { useViewOnly, ViewOnlyFieldset } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/config/admin";
import {
  reportFundraiserRevalidation,
  useFundraiser,
  useFundraiserAction,
  useSaveFundraiser,
} from "@/hooks/use-fundraisers";
import { EMPTY_DOC, type BlogDoc } from "@/lib/blog-content";
import {
  COPY_LIMITS,
  DEFAULT_DONATE_LABEL,
  DEFAULT_PHOTO_CAPTION,
  DEFAULT_THANKS_TEXT,
  DEFAULT_THANKS_TITLE,
  DEFAULT_VIEW_LABEL,
  FUNDRAISER_LIMITS,
  IMAGE_SIZES,
  IMAGE_SLOTS,
  MEDIA_TYPES,
  fundraiserState,
  type Fundraiser,
  type FundraiserAction,
  type FundraiserStatus,
  type ImageSlot,
  type MediaType,
} from "@/lib/fundraiser-contract";
import { PUBLIC_FUNDRAISER_URL } from "@/lib/fundraiser-links";

const text = copy.fundraisers;
const f = text.editor.fields;
const m = text.editor.media;
const c = text.editor.copyFields;

// Which draft field holds each screen size's photo; desktop is the original featured_image.
const SLOT_FIELD = {
  mobile: "featuredImageMobile",
  tablet: "featuredImageTablet",
  desktop: "featuredImage",
} as const satisfies Record<ImageSlot, string>;
// Preview frame per screen size, matching the standard shape.
const SLOT_ASPECT: Record<ImageSlot, string> = {
  mobile: "aspect-[4/5] mx-auto max-w-64",
  tablet: "aspect-[4/3] mx-auto max-w-lg",
  desktop: "aspect-video mx-auto max-w-2xl",
};

type Draft = {
  title: string;
  cause: string;
  summary: string;
  content: BlogDoc;
  mediaType: MediaType;
  featuredImage: string | null;
  featuredImageTablet: string | null;
  featuredImageMobile: string | null;
  featuredImageAlt: string;
  featuredVideo: string | null;
  photoCaption: string;
  thanksTitle: string;
  thanksText: string;
  goal: string;
  raised: string;
  donateUrl: string;
  viewButtonLabel: string;
  donateButtonLabel: string;
  // datetime-local strings in the editor's own time zone, "" when unset.
  startsAt: string;
  endsAt: string;
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function draftFrom(row: Fundraiser | null): Draft {
  return {
    title: row?.title ?? "",
    cause: row?.cause ?? "",
    summary: row?.summary ?? "",
    content: (row?.content as BlogDoc | undefined) ?? EMPTY_DOC,
    mediaType: row?.mediaType ?? "image",
    featuredImage: row?.featuredImage ?? null,
    featuredImageTablet: row?.featuredImageTablet ?? null,
    featuredImageMobile: row?.featuredImageMobile ?? null,
    featuredImageAlt: row?.featuredImageAlt ?? "",
    featuredVideo: row?.featuredVideo ?? null,
    photoCaption: row?.photoCaption ?? "",
    thanksTitle: row?.thanksTitle ?? "",
    thanksText: row?.thanksText ?? "",
    goal: row ? String(row.goalAmount) : "",
    raised: row ? String(row.raisedAmount) : "0",
    donateUrl: row?.donateUrl ?? "",
    viewButtonLabel: row?.viewButtonLabel ?? DEFAULT_VIEW_LABEL,
    donateButtonLabel: row?.donateButtonLabel ?? DEFAULT_DONATE_LABEL,
    startsAt: toLocalInput(row?.startsAt ?? null),
    endsAt: toLocalInput(row?.endsAt ?? null),
  };
}

// "1,50,000" or "₹ 150000" → 150000; anything unreadable becomes null so the server names the field.
function parseAmount(value: string): number | null {
  const cleaned = value.replace(/[₹,\s]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toBody(draft: Draft) {
  return {
    title: draft.title,
    cause: draft.cause,
    summary: draft.summary,
    content: draft.content,
    mediaType: draft.mediaType,
    featuredImage: draft.featuredImage,
    featuredImageTablet: draft.featuredImageTablet,
    featuredImageMobile: draft.featuredImageMobile,
    featuredImageAlt: draft.featuredImageAlt,
    featuredVideo: draft.featuredVideo,
    photoCaption: draft.photoCaption,
    thanksTitle: draft.thanksTitle,
    thanksText: draft.thanksText,
    goalAmount: parseAmount(draft.goal) as number,
    raisedAmount: parseAmount(draft.raised) ?? 0,
    donateUrl: draft.donateUrl,
    viewButtonLabel: draft.viewButtonLabel,
    donateButtonLabel: draft.donateButtonLabel,
    startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : null,
    endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : null,
  };
}

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span className="text-xs text-muted-foreground tabular-nums">
      {f.counter.replace("{n}", String(value.length)).replace("{max}", String(max))}
    </span>
  );
}

// `required`: needed to save at all. `liveRequired`: only needed to go live.
function Field({
  id,
  label,
  hint,
  counter,
  required = false,
  liveRequired = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  counter?: React.ReactNode;
  required?: boolean;
  liveRequired?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="flex flex-wrap items-center gap-1.5">
          <span>
            {label}
            {required ? (
              <span aria-hidden="true" className="ml-0.5 text-destructive">
                *
              </span>
            ) : null}
          </span>
          {required ? <span className="sr-only">{f.requiredSr}</span> : null}
          {liveRequired ? (
            <span className="rounded-full border border-amber-300/80 bg-amber-50 px-1.5 py-px text-[10px] font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300">
              {f.liveRequired}
            </span>
          ) : null}
        </Label>
        {counter}
      </div>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

// Entry point for both /fundraisers/new (`id` null) and /fundraisers/[id].
export function FundraiserEditor({ id }: { id: string | null }) {
  const query = useFundraiser(id);

  if (id && query.isError) {
    return <QueryErrorCard message={query.error.message} onRetry={() => query.refetch()} />;
  }
  if (id && !query.data) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <Skeleton className="h-[32rem] w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }
  // Keyed by id so moving between campaigns rebuilds the form from scratch.
  return <EditorForm key={id ?? "new"} row={query.data ?? null} />;
}

function EditorForm({ row }: { row: Fundraiser | null }) {
  const router = useRouter();
  const save = useSaveFundraiser();
  const act = useFundraiserAction();
  const viewOnly = useViewOnly();

  const [id, setId] = useState<string | null>(row?.id ?? null);
  const [status, setStatus] = useState<FundraiserStatus>(row?.status ?? "draft");
  const [draft, setDraft] = useState<Draft>(() => draftFrom(row));
  const [saved, setSaved] = useState(() => JSON.stringify(toBody(draftFrom(row))));
  const [pending, setPending] = useState<FundraiserAction | null>(null);
  const [slot, setSlot] = useState<ImageSlot>("desktop");
  const [error, setError] = useState<string | null>(null);

  const body = toBody(draft);
  const dirty = JSON.stringify(body) !== saved;
  useUnsavedChanges(dirty);
  const confirmLeave = useConfirmLeave();

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(intent: "save" | "publish") {
    setError(null);
    try {
      const result = await save.mutateAsync({ id, ...body, intent });
      setSaved(JSON.stringify(body));
      setStatus(result.status);
      reportFundraiserRevalidation(
        result,
        intent === "publish" ? text.toast.published : id ? text.toast.saved : text.toast.created,
      );
      if (!id) {
        setId(result.id);
        router.replace(`/fundraisers/${result.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      // Going live runs through the dialog, which shows the error itself.
      if (intent === "publish") throw err;
    }
  }

  async function runAction(action: FundraiserAction, reason: string | undefined) {
    if (action === "publish") {
      await submit("publish");
      return;
    }
    if (!id) return;
    const result = await act.mutateAsync({ id, action, reason });
    reportFundraiserRevalidation(result, action === "delete" ? text.toast.deleted : text.toast.ended);
    if (action === "delete") {
      setSaved(JSON.stringify(body));
      router.push("/fundraisers");
      return;
    }
    setStatus(result.status);
  }

  const busy = save.isPending || act.isPending;
  const isLive = status === "live";
  const state = fundraiserState({
    status,
    startsAt: body.startsAt,
    endsAt: body.endsAt,
  });
  const goal = parseAmount(draft.goal) ?? 0;
  const raised = parseAmount(draft.raised) ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            void confirmLeave().then((ok) => ok && router.push("/fundraisers"));
          }}
        >
          <ArrowLeft className="mr-1 size-4" aria-hidden="true" />
          {text.editor.back}
        </Button>
        <h1 className="font-heading text-2xl font-semibold">{viewOnly ? text.editor.viewTitle : id ? text.editor.editTitle : text.editor.newTitle}</h1>
        <FundraiserStateBadge state={state} />
        {dirty ? <span className="text-xs text-amber-600 dark:text-amber-400">{text.editor.unsaved}</span> : null}
        {row?.lastEditedBy ? (
          <span className="text-xs text-muted-foreground">
            {text.editor.lastEditedBy.replace("{who}", row.lastEditedBy)}
          </span>
        ) : null}

        <div className="ml-auto flex flex-wrap gap-2">
          {id && state === "live" ? (
            <Button variant="outline" render={<a href={PUBLIC_FUNDRAISER_URL} target="_blank" rel="noopener noreferrer" />}>
              <ExternalLink className="mr-1 size-4" aria-hidden="true" />
              {text.editor.viewLive}
            </Button>
          ) : null}
          {viewOnly ? null : isLive ? (
            <>
              <Button variant="outline" disabled={busy} onClick={() => setPending("end")}>
                {text.editor.end}
              </Button>
              <Button disabled={busy || !dirty} onClick={() => void submit("save")}>
                {save.isPending ? text.editor.saving : text.editor.save}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" disabled={busy || (Boolean(id) && !dirty)} onClick={() => void submit("save")}>
                {save.isPending ? text.editor.saving : text.editor.saveDraft}
              </Button>
              <Button disabled={busy} onClick={() => setPending("publish")}>
                {dirty || !id ? text.editor.saveAndPublish : text.editor.publish}
              </Button>
            </>
          )}
        </div>
      </div>

      <p className="text-sm text-muted-foreground">{text.stateHints[state]}</p>

      {error ? (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          <ViewOnlyFieldset>
            <Card>
              <CardHeader>
                <CardTitle>{text.editor.sections.content}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Field id="fr-title" label={f.title} required counter={<Counter value={draft.title} max={FUNDRAISER_LIMITS.title} />}>
                  <Input
                    id="fr-title"
                    value={draft.title}
                    maxLength={FUNDRAISER_LIMITS.title}
                    onChange={(event) => set("title", event.target.value)}
                    className="text-base font-medium"
                  />
                </Field>
                <Field id="fr-cause" label={f.cause} hint={f.causeHint}>
                  <Input
                    id="fr-cause"
                    value={draft.cause}
                    maxLength={FUNDRAISER_LIMITS.cause}
                    onChange={(event) => set("cause", event.target.value)}
                  />
                </Field>
                <Field
                  id="fr-summary"
                  label={f.summary}
                  hint={f.summaryHint}
                  required
                  counter={<Counter value={draft.summary} max={FUNDRAISER_LIMITS.summary} />}
                >
                  <Textarea
                    id="fr-summary"
                    rows={3}
                    value={draft.summary}
                    maxLength={FUNDRAISER_LIMITS.summary}
                    onChange={(event) => set("summary", event.target.value)}
                  />
                </Field>
                <div className="flex flex-col gap-1.5">
                  <span id="fr-body-label" className="text-sm font-medium">
                    {f.body}
                  </span>
                  <RichTextEditor
                    id="fr-body"
                    labelledBy="fr-body-label"
                    initialContent={draft.content}
                    onChange={(doc) => set("content", doc)}
                    onUploadImage={uploadBlogImage}
                    minHeightClass="min-h-48"
                  />
                  <p className="text-xs text-muted-foreground">{f.bodyHint}</p>
                </div>
              </CardContent>
            </Card>

          </ViewOnlyFieldset>

          <Card>
            {/* Device switch sits top-right, on the title line; shown only for photos. */}
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle>{text.editor.sections.media}</CardTitle>
              {draft.mediaType === "image" ? (
                <div role="tablist" aria-label={m.slotsLabel} className="inline-flex rounded-lg border bg-muted/40 p-0.5">
                  {IMAGE_SLOTS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="tab"
                      aria-selected={slot === s}
                      onClick={() => setSlot(s)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        slot === s ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {m.slots[s]}
                      {draft[SLOT_FIELD[s]] ? (
                        <span className="size-1.5 rounded-full bg-emerald-500" aria-label={m.slotFilled} />
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </CardHeader>
            <ViewOnlyFieldset>
              <CardContent className="flex flex-col gap-4">
                <Field id="fr-media-type" label={m.typeLabel} hint={m.typeHint}>
                  <div id="fr-media-type" role="radiogroup" className="grid grid-cols-2 gap-2">
                    {MEDIA_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        role="radio"
                        aria-checked={draft.mediaType === type}
                        onClick={() => set("mediaType", type)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                          draft.mediaType === type
                            ? "border-primary bg-primary/10 text-foreground"
                            : "text-muted-foreground hover:bg-muted/50"
                        }`}
                      >
                        {type === "image" ? <ImageIcon className="size-4" aria-hidden="true" /> : <Film className="size-4" aria-hidden="true" />}
                        {type === "image" ? m.photos : m.video}
                      </button>
                    ))}
                  </div>
                </Field>

                {draft.mediaType === "image" ? (
                  <>
                    <ImageField
                      key={slot}
                      id={`fr-image-${slot}`}
                      value={draft[SLOT_FIELD[slot]]}
                      onChange={(url) => set(SLOT_FIELD[slot], url)}
                      fit="contain"
                      aspectClass={SLOT_ASPECT[slot]}
                      recommended={IMAGE_SIZES[slot]}
                    />
                    <p className="-mt-2 text-xs text-muted-foreground">{m.slotHint}</p>
                    <Field id="fr-image-alt" label={f.imageAlt} hint={f.imageAltHint}>
                      <Input
                        id="fr-image-alt"
                        value={draft.featuredImageAlt}
                        maxLength={FUNDRAISER_LIMITS.alt}
                        onChange={(event) => set("featuredImageAlt", event.target.value)}
                      />
                    </Field>
                  </>
                ) : (
                  <VideoField id="fr-video" value={draft.featuredVideo} onChange={(url) => set("featuredVideo", url)} />
                )}
                <Field
                  id="fr-photo-caption"
                  label={c.photoCaption}
                  hint={c.defaultHint.replace("{text}", DEFAULT_PHOTO_CAPTION)}
                  counter={<Counter value={draft.photoCaption} max={COPY_LIMITS.photoCaption} />}
                >
                  <Input
                    id="fr-photo-caption"
                    value={draft.photoCaption}
                    placeholder={DEFAULT_PHOTO_CAPTION}
                    maxLength={COPY_LIMITS.photoCaption}
                    onChange={(event) => set("photoCaption", event.target.value)}
                  />
                </Field>
              </CardContent>
            </ViewOnlyFieldset>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <ViewOnlyFieldset>
            <Card>
              <CardHeader>
                <CardTitle>{text.editor.sections.money}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field id="fr-goal" label={f.goal} required>
                    <Input
                      id="fr-goal"
                      inputMode="numeric"
                      value={draft.goal}
                      onChange={(event) => set("goal", event.target.value.replace(/[^\d,₹\s]/g, ""))}
                      className="tabular-nums"
                    />
                  </Field>
                  <Field id="fr-raised" label={f.raised}>
                    <Input
                      id="fr-raised"
                      inputMode="numeric"
                      value={draft.raised}
                      onChange={(event) => set("raised", event.target.value.replace(/[^\d,₹\s]/g, ""))}
                      className="tabular-nums"
                    />
                  </Field>
                </div>
                <p className="-mt-2 text-xs text-muted-foreground">{f.raisedHint}</p>
                <div className="flex flex-col gap-1.5 rounded-md border bg-muted/30 p-3">
                  <span className="text-xs text-muted-foreground">{f.preview}</span>
                  <span className="text-sm tabular-nums">
                    <span className="font-semibold">{formatInr(raised)}</span>{" "}
                    <span className="text-muted-foreground">
                      {text.ofGoal.replace("{goal}", formatInr(goal))} · {percentRaised(raised, goal)}%
                    </span>
                  </span>
                  <RaisedBar raised={raised} goal={goal} />
                </div>
                <Field id="fr-donate-url" label={f.donateUrl} hint={f.donateUrlHint} liveRequired>
                  <Input
                    id="fr-donate-url"
                    type="url"
                    placeholder="https://"
                    value={draft.donateUrl}
                    maxLength={FUNDRAISER_LIMITS.url}
                    onChange={(event) => set("donateUrl", event.target.value)}
                  />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{text.editor.sections.buttons}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Field
                  id="fr-view-label"
                  label={f.viewLabel}
                  hint={f.viewLabelHint}
                  counter={<Counter value={draft.viewButtonLabel} max={FUNDRAISER_LIMITS.buttonLabel} />}
                >
                  <Input
                    id="fr-view-label"
                    value={draft.viewButtonLabel}
                    placeholder={DEFAULT_VIEW_LABEL}
                    maxLength={FUNDRAISER_LIMITS.buttonLabel}
                    onChange={(event) => set("viewButtonLabel", event.target.value)}
                  />
                </Field>
                <Field
                  id="fr-donate-label"
                  label={f.donateLabel}
                  hint={f.donateLabelHint}
                  counter={<Counter value={draft.donateButtonLabel} max={FUNDRAISER_LIMITS.buttonLabel} />}
                >
                  <Input
                    id="fr-donate-label"
                    value={draft.donateButtonLabel}
                    placeholder={DEFAULT_DONATE_LABEL}
                    maxLength={FUNDRAISER_LIMITS.buttonLabel}
                    onChange={(event) => set("donateButtonLabel", event.target.value)}
                  />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{text.editor.sections.dates}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Field id="fr-starts" label={f.startsAt} liveRequired>
                  <TimePicker id="fr-starts" value={draft.startsAt} onChange={(next) => set("startsAt", next)} clearable />
                </Field>
                <Field id="fr-ends" label={f.endsAt} hint={f.datesHint} liveRequired>
                  <TimePicker id="fr-ends" value={draft.endsAt} onChange={(next) => set("endsAt", next)} clearable />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{text.editor.sections.copy}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Field
                  id="fr-thanks-title"
                  label={c.thanksTitle}
                  hint={c.defaultHint.replace("{text}", DEFAULT_THANKS_TITLE)}
                  counter={<Counter value={draft.thanksTitle} max={COPY_LIMITS.thanksTitle} />}
                >
                  <Input
                    id="fr-thanks-title"
                    value={draft.thanksTitle}
                    placeholder={DEFAULT_THANKS_TITLE}
                    maxLength={COPY_LIMITS.thanksTitle}
                    onChange={(event) => set("thanksTitle", event.target.value)}
                  />
                </Field>
                <Field
                  id="fr-thanks-text"
                  label={c.thanksText}
                  hint={c.defaultHint.replace("{text}", DEFAULT_THANKS_TEXT)}
                  counter={<Counter value={draft.thanksText} max={COPY_LIMITS.thanksText} />}
                >
                  <Textarea
                    id="fr-thanks-text"
                    rows={2}
                    value={draft.thanksText}
                    placeholder={DEFAULT_THANKS_TEXT}
                    maxLength={COPY_LIMITS.thanksText}
                    onChange={(event) => set("thanksText", event.target.value)}
                  />
                </Field>
              </CardContent>
            </Card>

          </ViewOnlyFieldset>

          {id && !viewOnly ? (
            <Button variant="destructive" disabled={busy} onClick={() => setPending("delete")}>
              {text.rowActions.delete}
            </Button>
          ) : null}
        </div>
      </div>

      {pending ? (
        <FundraiserActionDialog
          key={pending}
          action={pending}
          title={draft.title || text.editor.newTitle}
          isPending={busy}
          onConfirm={(reason) => runAction(pending, reason)}
          onOpenChange={(open) => (open ? null : setPending(null))}
        />
      ) : null}
    </div>
  );
}
