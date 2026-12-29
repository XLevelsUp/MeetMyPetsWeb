"use client";

import { CalendarOff, Clock, ExternalLink, MapPin, Package, PenLine, Phone, Plus, Scissors, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { toast } from "sonner";

import { ReasonDialog } from "@/components/business-verification/reason-dialog";
import { BusinessStatusBadge } from "@/components/businesses/business-status-badge";
import { SectionTitle } from "@/components/businesses/section-title";
import { useViewOnly, ViewOnlyFieldset } from "@/components/providers/view-only-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSaveCopy } from "@/hooks/use-business-copy";
import { buildChanges, COPY_LIMITS, copyProblems, PRICE_TYPES, type CopyBusiness, type CopyHours, type PriceType } from "@/lib/business-copy-contract";
import { WEEK_ORDER } from "@/lib/opening-schedule";
import { cn } from "@/lib/utils";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const PRICE_LABELS: Record<PriceType, string> = { fixed: "Fixed price", starting_from: "Starting from", on_request: "On request" };
// Unset hides the link, so one environment never opens another environment's pages.
const SPOTS_URL = process.env.NEXT_PUBLIC_PETSPOTS_URL?.replace(/\/+$/, "") || null;
const SELECT = "h-9 w-full rounded-md border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const PRESETS = ["Fixed a typo or a wrong detail on the page.", "The owner asked us to update this.", "Removed content that breaks MeetMyPets rules."];

// One row per day, so the list always shows the whole week; a missing day reads as closed.
function fullWeek(hours: CopyHours[]): CopyHours[] {
  const out = hours.filter((h) => h.shift === 1);
  for (let d = 1; d <= 7; d++) if (!out.some((h) => h.day === d && h.shift === 1)) out.push({ day: d, shift: 1, open: false, opensAt: "09:00", closesAt: "20:00" });
  return out.sort((a, z) => a.day - z.day || a.shift - z.shift);
}

function Field({ label, error, count, max, children, className }: { label: string; error?: string; count?: number; max?: number; children: (id: string) => React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {max !== undefined && count !== undefined ? <span className={cn("text-xs tabular-nums", count > max ? "text-destructive" : "text-muted-foreground")}>{count}/{max}</span> : null}
      </div>
      {children(id)}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

function Check({ checked, onChange, label, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; label: string; ariaLabel?: string }) {
  return (
    <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" aria-label={ariaLabel} checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-foreground" />
      {label}
    </label>
  );
}

export function CopyEditor({ business }: { business: CopyBusiness }) {
  const original = useMemo(() => ({ ...business, hours: fullWeek(business.hours) }), [business]);
  const [draft, setDraft] = useState<CopyBusiness>(original);
  const [saving, setSaving] = useState(false);
  const save = useSaveCopy(business.id);
  const viewOnly = useViewOnly();
  const set = (patch: Partial<CopyBusiness>) => setDraft((d) => ({ ...d, ...patch }));

  const changes = useMemo(() => buildChanges(original, draft), [original, draft]);
  const changeCount = Object.keys(changes).filter((k) => k !== "opening_schedule").length;
  const problems = useMemo(() => copyProblems(draft, original), [original, draft]);
  const blocked = Object.keys(problems).length > 0;

  const setService = (i: number, patch: Partial<CopyBusiness["services"][number]>) => set({ services: draft.services.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const setProduct = (i: number, patch: Partial<CopyBusiness["products"][number]>) => set({ products: draft.products.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const setOpen = (day: number, open: boolean) => set({ hours: draft.hours.map((h) => (h.day === day ? { ...h, open } : h)) });
  const setHoliday = (i: number, patch: Partial<CopyBusiness["holidays"][number]>) => set({ holidays: draft.holidays.map((h, j) => (j === i ? { ...h, ...patch } : h)) });

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-lg font-semibold [overflow-wrap:anywhere]">{original.name || original.slug}</h2>
              <BusinessStatusBadge status={original.status} closed={original.closed} />
            </div>
            {viewOnly ? null : (
              <p className="text-xs text-muted-foreground">Edits go live straight away. A verified business stays verified. Email, GST number and the page link can&apos;t be changed here.</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {original.slug && SPOTS_URL ? (
              <Button variant="outline" size="sm" className="gap-1.5" render={<a href={`${SPOTS_URL}/${original.slug}`} target="_blank" rel="noopener noreferrer" />}>
                Open page
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" render={<Link href={`/businesses/${original.id}`} />}>
              Full details
            </Button>
          </div>
        </CardContent>
      </Card>

      <ViewOnlyFieldset>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <SectionTitle icon={PenLine}>Page text</SectionTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Field label="Business name" error={problems.name} count={draft.name.trim().length} max={COPY_LIMITS.name}>
                {(id) => <Input id={id} value={draft.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={Boolean(problems.name)} />}
              </Field>
              <Field label="Tagline" error={problems.tagline} count={draft.tagline.trim().length} max={COPY_LIMITS.tagline}>
                {(id) => <Input id={id} value={draft.tagline} onChange={(e) => set({ tagline: e.target.value })} aria-invalid={Boolean(problems.tagline)} />}
              </Field>
              <Field label="Description" error={problems.description} count={draft.description.trim().length} max={COPY_LIMITS.description}>
                {(id) => <Textarea id={id} rows={5} value={draft.description} onChange={(e) => set({ description: e.target.value })} aria-invalid={Boolean(problems.description)} />}
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <Field label="Year established" error={problems.establishedYear}>
                  {(id) => <Input id={id} inputMode="numeric" maxLength={4} value={draft.establishedYear} onChange={(e) => set({ establishedYear: e.target.value.replace(/\D/g, "") })} />}
                </Field>
                <Field label="Social media link">
                  {(id) => <Input id={id} type="url" maxLength={COPY_LIMITS.social} value={draft.socialUrl} onChange={(e) => set({ socialUrl: e.target.value })} />}
                </Field>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <SectionTitle icon={Phone}>Contact</SectionTitle>
                <CardDescription className={cn(viewOnly && "hidden")}>The owner gets a notification when staff change a phone or WhatsApp number.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Field label="Phone" error={problems.phone}>
                  {(id) => <Input id={id} type="tel" inputMode="tel" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} />}
                </Field>
                <Check checked={draft.whatsappSameAsPhone} onChange={(whatsappSameAsPhone) => set({ whatsappSameAsPhone })} label="WhatsApp is the same number" />
                {draft.whatsappSameAsPhone ? null : (
                  <Field label="WhatsApp" error={problems.whatsapp}>
                    {(id) => <Input id={id} type="tel" inputMode="tel" value={draft.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} />}
                  </Field>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <SectionTitle icon={UserRound}>Owner name on the page</SectionTitle>
                <CardDescription className={cn(viewOnly && "hidden")}>Shown as &quot;Owner&quot; on the verified card. Use the name on the owner&apos;s ID. Leave it empty to hide the line.</CardDescription>
              </CardHeader>
              <CardContent>
                <Field label="Name shown" error={problems.ownerPublicName}>
                  {(id) => <Input id={id} maxLength={COPY_LIMITS.ownerName} value={draft.ownerPublicName} onChange={(e) => set({ ownerPublicName: e.target.value })} placeholder="e.g. Ravi Kumar" />}
                </Field>
              </CardContent>
            </Card>
          </div>
        </div>

        <Card>
          <CardHeader>
            <SectionTitle icon={MapPin}>Address and map pin</SectionTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Address" className="md:col-span-2 xl:col-span-3">
              {(id) => <Input id={id} maxLength={COPY_LIMITS.address} value={draft.addressLine1} onChange={(e) => set({ addressLine1: e.target.value })} />}
            </Field>
            <Field label="Area">{(id) => <Input id={id} value={draft.area} onChange={(e) => set({ area: e.target.value })} />}</Field>
            <Field label="City">{(id) => <Input id={id} value={draft.city} onChange={(e) => set({ city: e.target.value })} />}</Field>
            <Field label="State">{(id) => <Input id={id} value={draft.state} onChange={(e) => set({ state: e.target.value })} />}</Field>
            <Field label="PIN code" error={problems.pinCode}>
              {(id) => <Input id={id} inputMode="numeric" maxLength={6} value={draft.pinCode} onChange={(e) => set({ pinCode: e.target.value.replace(/\D/g, "") })} />}
            </Field>
            <Field label="Latitude" error={problems.latitude}>
              {(id) => <Input id={id} inputMode="decimal" value={draft.latitude} onChange={(e) => set({ latitude: e.target.value })} />}
            </Field>
            <Field label="Longitude" error={problems.longitude}>
              {(id) => <Input id={id} inputMode="decimal" value={draft.longitude} onChange={(e) => set({ longitude: e.target.value })} />}
            </Field>
            <div className="md:col-span-2 xl:col-span-3">
              <Check checked={draft.hideExactAddress} onChange={(hideExactAddress) => set({ hideExactAddress })} label="Hide the exact address (show area and city only)" />
            </div>
          </CardContent>
        </Card>

        {draft.offersServices || draft.services.length > 0 ? (
          <Card>
            <CardHeader>
              <SectionTitle icon={Scissors}>Services ({draft.services.length} of {COPY_LIMITS.services})</SectionTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {draft.services.map((s, i) => (
                <div key={s.id ?? `new-${i}`} className="grid grid-cols-1 gap-3 rounded-lg border p-3 md:grid-cols-[minmax(0,1.4fr)_10rem_8rem_auto] md:items-start">
                  <div className="flex flex-col gap-3">
                    <Field label="Name" error={problems[`services.${i}.name`]}>
                      {(id) => <Input id={id} maxLength={COPY_LIMITS.itemName} value={s.name} onChange={(e) => setService(i, { name: e.target.value })} />}
                    </Field>
                    <Field label="Short note" error={problems[`services.${i}.note`]} count={s.note.trim().length} max={COPY_LIMITS.serviceNote}>
                      {(id) => <Textarea id={id} rows={2} value={s.note} onChange={(e) => setService(i, { note: e.target.value })} />}
                    </Field>
                  </div>
                  <Field label="Price type">
                    {(id) => (
                      <select id={id} value={s.priceType} onChange={(e) => setService(i, { priceType: e.target.value as PriceType })} className={SELECT}>
                        {PRICE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {PRICE_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                  <Field label="Price (₹)" error={problems[`services.${i}.price`]}>
                    {(id) => (
                      <Input id={id} type="number" min={0} inputMode="numeric" disabled={s.priceType === "on_request"} value={s.priceType === "on_request" || s.price === null ? "" : s.price} onChange={(e) => setService(i, { price: e.target.value === "" ? null : Number(e.target.value) })} />
                    )}
                  </Field>
                  <Button variant="ghost" size="icon" className={cn("mt-6 self-start text-muted-foreground hover:text-destructive", viewOnly && "hidden")} aria-label={`Remove ${s.name || "this service"}`} onClick={() => set({ services: draft.services.filter((_, j) => j !== i) })}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              ))}
              {draft.services.length < COPY_LIMITS.services && !viewOnly ? (
                <Button variant="outline" size="sm" className="w-fit gap-1.5" onClick={() => set({ services: [...draft.services, { id: null, name: "", note: "", priceType: "fixed", price: null }] })}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add a service
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {draft.sellsProducts || draft.products.length > 0 ? (
          <Card>
            <CardHeader>
              <SectionTitle icon={Package}>Products ({draft.products.length} of {COPY_LIMITS.products})</SectionTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {draft.products.map((p, i) => (
                <div key={p.id ?? `new-${i}`} className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_8rem_auto_auto] sm:items-start">
                  <Field label="Name" error={problems[`products.${i}.name`]}>
                    {(id) => <Input id={id} maxLength={COPY_LIMITS.itemName} value={p.name} onChange={(e) => setProduct(i, { name: e.target.value })} />}
                  </Field>
                  <Field label="Price (₹)" error={problems[`products.${i}.price`]}>
                    {(id) => <Input id={id} type="number" min={0} inputMode="numeric" value={p.price ?? ""} onChange={(e) => setProduct(i, { price: e.target.value === "" ? null : Number(e.target.value) })} />}
                  </Field>
                  <div className="sm:mt-6">
                    <Check checked={p.inStock} onChange={(inStock) => setProduct(i, { inStock })} label="In stock" />
                  </div>
                  <Button variant="ghost" size="icon" className={cn("self-start text-muted-foreground hover:text-destructive sm:mt-6", viewOnly && "hidden")} aria-label={`Remove ${p.name || "this product"}`} onClick={() => set({ products: draft.products.filter((_, j) => j !== i) })}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              ))}
              {draft.products.length < COPY_LIMITS.products && !viewOnly ? (
                <Button variant="outline" size="sm" className="w-fit gap-1.5" onClick={() => set({ products: [...draft.products, { id: null, name: "", price: null, inStock: true }] })}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add a product
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Card>
            <CardHeader>
              <SectionTitle icon={Clock}>Opening hours</SectionTitle>
              <CardDescription className={cn(viewOnly && "hidden")}>Tick the open days. Changing them sets the schedule to &quot;Custom&quot;.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col divide-y">
                {WEEK_ORDER.map((i) => {
                  const dayName = DAYS[i];
                  const day = i + 1;
                  const open = draft.hours.some((h) => h.day === day && h.open);
                  return (
                    <li key={dayName} className="flex items-center gap-3 py-1.5">
                      <span className="w-28 shrink-0 text-sm font-medium">{dayName}</span>
                      <Check checked={open} onChange={(next) => setOpen(day, next)} label={open ? "Open" : "Closed"} ariaLabel={`${dayName} open`} />
                    </li>
                  );
                })}
              </ul>
              {problems.hours ? <p className="text-xs text-destructive">{problems.hours}</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <SectionTitle icon={CalendarOff}>Holidays and special days</SectionTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {draft.holidays.length === 0 ? <p className="text-sm text-muted-foreground">No special days.</p> : null}
              {draft.holidays.map((h, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-lg border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input type="date" aria-label="Date" value={h.date} onChange={(e) => setHoliday(i, { date: e.target.value })} className="w-40" />
                    <Check checked={h.closed} onChange={(closed) => setHoliday(i, { closed, opensAt: closed ? null : (h.opensAt ?? "10:00"), closesAt: closed ? null : (h.closesAt ?? "14:00") })} label="Closed all day" />
                    <Button variant="ghost" size="icon" className={cn("ml-auto text-muted-foreground hover:text-destructive", viewOnly && "hidden")} aria-label="Remove this day" onClick={() => set({ holidays: draft.holidays.filter((_, j) => j !== i) })}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                  {h.closed ? null : (
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <Input type="time" aria-label="Opens" value={h.opensAt ?? ""} onChange={(e) => setHoliday(i, { opensAt: e.target.value || null })} className="w-28" />
                      to
                      <Input type="time" aria-label="Closes" value={h.closesAt ?? ""} onChange={(e) => setHoliday(i, { closesAt: e.target.value || null })} className="w-28" />
                    </div>
                  )}
                  <Input aria-label="Note" maxLength={COPY_LIMITS.holidayNote} placeholder="Note, e.g. Diwali" value={h.note} onChange={(e) => setHoliday(i, { note: e.target.value })} />
                  {problems[`holidays.${i}`] ? <p className="text-xs text-destructive">{problems[`holidays.${i}`]}</p> : null}
                </div>
              ))}
              <Button variant="outline" size="sm" className={cn("w-fit gap-1.5", viewOnly && "hidden")} onClick={() => set({ holidays: [...draft.holidays, { date: "", closed: true, opensAt: null, closesAt: null, note: "" }] })}>
                <Plus className="size-4" aria-hidden="true" />
                Add a day
              </Button>
            </CardContent>
          </Card>
        </div>

      </ViewOnlyFieldset>

      {/* Always in reach: how much changed, and Save, which asks for the reason the audit log keeps */}
      <div className={cn("sticky bottom-0 z-30 -mx-4 mt-2 border-t bg-background/95 backdrop-blur md:-mx-6", viewOnly && "hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {changeCount === 0 ? "No changes yet" : `${changeCount} ${changeCount === 1 ? "change" : "changes"} not saved`}
            {blocked && changeCount > 0 ? " · fix the highlighted fields first" : ""}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={changeCount === 0} onClick={() => setDraft(original)}>
              Discard
            </Button>
            <Button disabled={changeCount === 0 || blocked} onClick={() => setSaving(true)}>
              Save changes
            </Button>
          </div>
        </div>
      </div>

      {saving ? (
        <ReasonDialog
          open
          onOpenChange={(open) => !open && setSaving(false)}
          title="Save these changes?"
          description="They go live on the business page straight away and are recorded in Audit Logs with your reason."
          confirmLabel="Save changes"
          variant="default"
          presets={PRESETS}
          isPending={save.isPending}
          onConfirm={async (reason) => {
            const result = await save.mutateAsync({ reason, changes });
            toast.success(`Saved ${result.changed.length} ${result.changed.length === 1 ? "change" : "changes"}. The page is updated.`);
          }}
        />
      ) : null}
    </div>
  );
}
