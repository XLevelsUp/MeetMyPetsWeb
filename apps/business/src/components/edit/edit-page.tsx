"use client";

import { ArrowUpRight, BadgeCheck, Briefcase, ChevronRight, CircleAlert, CircleCheck, Clock, Eye, LoaderCircle, Lock, Paintbrush, Phone, ShoppingBag, Store, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Avatar, PagePreview } from "@/components/edit/page-preview";
import { PhotoSlot } from "@/components/edit/photo-slot";
import { Logo } from "@/components/logo";
import { ChoiceChips, Field, TextInput, Toggle } from "@/components/register/fields";
import { BusinessFields, ColourFields, DescriptionField, Group, LocationFields, PetsField, StepHours, StepOffer, WhatsAppFields } from "@/components/register/form-one-steps";
import { GalleryField } from "@/components/register/gallery-field";
import { GoogleButton } from "@/components/register/google-button";
import { useObjectUrl } from "@/components/register/live-preview";
import { HolidayFields, MoreFields } from "@/components/register/optional-details";
import { Button, ButtonLink } from "@/components/ui";
import { site } from "@/config/business";
import { onSignedIn, signedInEmail } from "@/lib/register/connection";
import { changesIn, saveSection, sectionErrors, withSection, type Answers, type Section } from "@/lib/register/edit";
import { emptyFiles, emptyFormOne, isVet, offersServices, scheduleFromHours, sellsProducts, textOn, type FormFiles, type FormOne, type Optional } from "@/lib/register/form-state";
import { loadLimits } from "@/lib/register/limits";
import { withoutUndefined } from "@/lib/register/load-public";
import { BOOKING_MODES, LIMITS, OPENING_SCHEDULES } from "@/lib/register/options";
import { loadOwned, mediaUrl, SaveError, type OwnedBusiness } from "@/lib/register/save";
import { cn } from "@/lib/utils";

const SECTIONS: { id: Section; label: string; short?: string; icon: LucideIcon }[] = [
  { id: "about", label: "About", icon: Store },
  { id: "look", label: "Photos & colours", short: "Photos", icon: Paintbrush },
  { id: "offer", label: "Services & products", short: "Services", icon: ShoppingBag },
  { id: "hours", label: "Opening hours", short: "Hours", icon: Clock },
  { id: "contact", label: "Contact", icon: Phone },
  { id: "details", label: "Business details", short: "Details", icon: Briefcase },
];

type Loaded = { biz: OwnedBusiness; base: Answers };
type View = { kind: "loading" | "signed_out" | "not_yours" | "failed" } | { kind: "unfinished"; reason: string | null } | ({ kind: "ready" } & Loaded);

const answersOf = (biz: OwnedBusiness): Answers => ({ f: { ...emptyFormOne(), ...withoutUndefined(biz.f) }, o: biz.o });
const supportHref = (slug: string) => `mailto:${site.reportEmail}?subject=${encodeURIComponent(`Change my business details: ${site.url}/${slug}`)}`;

const HOST = site.url.replace(/^https?:\/\//, "");
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// One line under each menu item: what is on the page now.
function summaryOf(id: Section, { f, o }: Answers): string {
  if (id === "about") return o.tagline.trim() || "No tagline yet";
  if (id === "look") return count([f.logoPath, f.coverPath, f.heroPath].filter(Boolean).length + o.gallery.length, "photo");
  if (id === "offer") {
    const services = offersServices(f.businessModel) ? [count(f.services.filter((s) => s.name.trim()).length, "service")] : [];
    return [...services, ...(sellsProducts(f.businessModel) ? [count(o.products.length, "product")] : [])].join(" · ");
  }
  if (id === "hours") return OPENING_SCHEDULES.find((s) => s.code === (f.openingSchedule || scheduleFromHours(f.hours)))?.name ?? "";
  if (id === "contact") return f.phone;
  return [f.area, f.city].filter((x) => x.trim()).join(", ");
}

// What makes a page look complete, most noticeable first.
function strengthOf({ f, o }: Answers): { score: number; next: { label: string; section: Section } | null } {
  const checks: [boolean, string, Section][] = [
    [Boolean(f.heroPath), "Add a main photo", "look"],
    [Boolean(f.logoPath), "Add your logo", "look"],
    [Boolean(o.tagline.trim()), "Write a tagline", "about"],
    [o.gallery.length > 0, "Add gallery photos", "look"],
    [f.description.trim().length >= 100, "Tell pet parents more about you", "about"],
    [[...f.services, ...o.products].some((r) => r.photoPath), "Add a photo to a service or product", "offer"],
    [Boolean(f.coverPath), "Add a cover photo", "look"],
    [Boolean(o.socialUrl.trim()), "Add your Instagram link", "about"],
    [f.allPets || f.petTypes.length > 0, "Choose the pets you serve", "about"],
    [Boolean(o.establishedYear), "Add the year you started", "about"],
  ];
  const missing = checks.find(([done]) => !done);
  return { score: Math.round((checks.filter(([done]) => done).length / checks.length) * 100), next: missing ? { label: missing[1], section: missing[2] } : null };
}

export function EditPage({ slug }: { slug: string }) {
  const [view, setView] = useState<View>({ kind: "loading" });

  const load = useCallback(async () => {
    try {
      if (!(await signedInEmail())) return setView({ kind: "signed_out" });
      await loadLimits();
      const biz = await loadOwned("slug", slug);
      if (!biz) return setView({ kind: "not_yours" });
      // These two still have to be sent for review, which only the registration form does.
      if (biz.status === "draft" || biz.status === "changes_needed") return setView({ kind: "unfinished", reason: biz.reason });
      setView({ kind: "ready", biz, base: answersOf(biz) });
    } catch (e) {
      console.warn("Couldn't open the editor:", e);
      setView({ kind: "failed" });
    }
  }, [slug]);

  // Runs once for the session already here, and again if a Google return finishes after the page opened.
  const opened = useRef(false);
  useEffect(() => {
    const open = () => {
      if (opened.current) return;
      opened.current = true;
      void load();
    };
    const stop = onSignedIn(open);
    void signedInEmail().then((email) => (email ? open() : setView((v) => (v.kind === "loading" ? { kind: "signed_out" } : v))));
    return stop;
  }, [load]);

  const retry = () => {
    setView({ kind: "loading" });
    void load();
  };

  return (
    <>
      <header className="studio-glass sticky top-0 z-30 border-b bg-surface/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-16 w-full max-w-[88rem] items-center justify-between gap-3 px-4 md:px-6 lg:px-8">
          <Link href="/" aria-label="PetSpots home" className="rounded-sm">
            <Logo />
          </Link>
          <Link href={`/${slug}`} className="inline-flex h-11 items-center gap-1.5 rounded-full border bg-surface px-4 text-[15px] font-semibold text-ink transition active:scale-[0.97] hover:bg-surface-subtle">
            View my page
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </header>
      <main id="main" className="studio mx-auto w-full max-w-[88rem] flex-1 px-4 pt-3 pb-24 md:px-6 md:pb-10 md:pt-6 lg:px-8">
        {view.kind === "ready" ? (
          <Editor key={view.biz.id} loaded={view} />
        ) : view.kind === "loading" ? (
          <div role="status" className="flex flex-col gap-6 motion-safe:animate-pulse">
            <span className="sr-only">Opening your page…</span>
            <div className="h-44 rounded-[2rem] bg-line/70 md:h-52" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
              <div className="h-16 rounded-3xl bg-line/60 lg:h-96" />
              <div className="h-96 rounded-3xl bg-line/60" />
            </div>
          </div>
        ) : (
          <section className="mx-auto mt-6 flex w-full max-w-md flex-col gap-5 rounded-[2rem] border bg-surface p-7 text-center shadow-layer md:mt-14 md:p-10">
            <span aria-hidden="true" className="mx-auto flex size-14 items-center justify-center rounded-full bg-selected text-petspots-text">
              {view.kind === "signed_out" || view.kind === "not_yours" ? <Lock className="size-6" /> : view.kind === "failed" ? <CircleAlert className="size-6" /> : <Paintbrush className="size-6" />}
            </span>
            {view.kind === "signed_out" ? (
              <>
                <h1 className="font-heading text-2xl font-semibold text-ink">Log in to edit your page</h1>
                <GoogleButton returnPath={`/${slug}/edit`} />
              </>
            ) : view.kind === "not_yours" ? (
              <>
                <h1 className="font-heading text-2xl font-semibold text-ink">You can&apos;t edit this page</h1>
                <p className="text-[15px] text-ink-muted">Log in with the account that registered this business.</p>
                <GoogleButton returnPath={`/${slug}/edit`} label="Use another account" />
              </>
            ) : view.kind === "unfinished" ? (
              <>
                <h1 className="font-heading text-2xl font-semibold text-ink">Finish your registration</h1>
                <p className="text-[15px] text-ink-muted">{view.reason ? `Our team asked for a change: ${view.reason}` : "Complete your registration first, then you can edit your page here."}</p>
                <ButtonLink href="/register">Continue registration</ButtonLink>
              </>
            ) : (
              <>
                <h1 className="font-heading text-2xl font-semibold text-ink">We couldn&apos;t open your page</h1>
                <p className="text-[15px] text-ink-muted">Check your internet connection and try again.</p>
                <Button type="button" onClick={retry}>Try again</Button>
              </>
            )}
          </section>
        )}
      </main>
    </>
  );
}

function Editor({ loaded }: { loaded: Loaded }) {
  const [biz, setBiz] = useState(loaded.biz);
  const [base, setBase] = useState(loaded.base);
  const [now, setNow] = useState(loaded.base);
  const [files, setFiles] = useState<FormFiles>(emptyFiles);
  const [section, setSection] = useState<Section>("about");
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const warning = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDialogElement>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const coverUrl = useObjectUrl(files.cover) ?? mediaUrl(base.f.coverPath);
  const logoUrl = useObjectUrl(files.logo) ?? mediaUrl(base.f.logoPath);

  const verified = biz.status === "verified";
  // The database refuses these changes while a business is suspended.
  const locked = section === "details" && biz.status === "suspended";
  const changed = Object.fromEntries(SECTIONS.map((s) => [s.id, changesIn(s.id, base, now, files)])) as Record<Section, ReturnType<typeof changesIn>>;
  const dirty = SECTIONS.some((s) => changed[s.id].any);
  const allErrors = sectionErrors(section, base, now, biz.ownerNameHidden);
  const errors = showErrors ? allErrors : {};
  const { f, o } = withSection(section, now, base);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // "Saved" says its piece and leaves; problems stay until the next change.
  useEffect(() => {
    if (!note?.ok) return;
    const t = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(t);
  }, [note]);

  const set = (patch: Partial<FormOne>) => {
    setNote(null);
    setNow((n) => ({ ...n, f: { ...n.f, ...patch } }));
  };
  const setOpt = (patch: Partial<Optional>) => {
    setNote(null);
    setNow((n) => ({ ...n, o: { ...n.o, ...patch } }));
  };
  const setFile = (key: keyof FormFiles, file: File | null) => {
    setNote(null);
    setFiles((x) => ({ ...x, [key]: file }));
  };

  function open(id: Section) {
    setSection(id);
    setShowErrors(false);
    setNote(null);
    // A new part starts at its top, never halfway down where the last one was left.
    requestAnimationFrame(() => {
      if ((column.current?.getBoundingClientRect().top ?? 0) < 0) column.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  function discard() {
    setNow((n) => withSection(section, base, n));
    if (section === "look") setFiles(emptyFiles());
    setShowErrors(false);
    setNote(null);
  }

  function ask() {
    if (Object.keys(allErrors).length > 0) {
      setShowErrors(true);
      setNote({ ok: false, text: "Check the details marked in red." });
      requestAnimationFrame(() => {
        const first = panel.current?.querySelector<HTMLElement>('[role="alert"], [aria-invalid="true"]');
        first?.scrollIntoView({ block: "center" });
        if (first?.matches("input, select, textarea")) first.focus({ preventScroll: true });
      });
      return;
    }
    if (verified && changed[section].needsReview) warning.current?.showModal();
    else void save();
  }

  // Reads the business back, so the page always compares with what the database really holds.
  async function refresh(): Promise<Answers> {
    const fresh = await loadOwned("id", biz.id);
    if (!fresh) throw new SaveError("Reload the page to see your latest details.");
    const next = answersOf(fresh);
    setBiz(fresh);
    setBase(next);
    return next;
  }

  async function save() {
    warning.current?.close();
    setSaving(true);
    setNote(null);
    const model = base.f.businessModel;
    try {
      await saveSection(section, biz.id, base, now, files, biz.hasVerification, (patch) => setNow((n) => ({ f: { ...n.f, ...patch.f }, o: { ...n.o, ...patch.o } })));
    } catch (e) {
      // Part of it may be saved: compare with the database again so a second try sends only the rest.
      await refresh().catch(() => {});
      setNote({ ok: false, text: e instanceof SaveError ? e.message : "Something went wrong and this wasn't saved. Try again." });
      setSaving(false);
      return;
    }
    try {
      const next = await refresh();
      setNow((n) => withSection(section, next, n));
      if (section === "look") setFiles(emptyFiles());
      if (next.f.slug !== base.f.slug) window.history.replaceState(null, "", `/${next.f.slug}/edit`);
      const newSide = section === "details" && ((sellsProducts(next.f.businessModel) && !sellsProducts(model)) || (offersServices(next.f.businessModel) && !offersServices(model)));
      setNote({ ok: true, text: newSide ? "Saved. Now fill in Services & products." : "Saved" });
      setShowErrors(false);
    } catch {
      setNote({ ok: false, text: "Your changes are saved, but we couldn't refresh this page. Reload it before editing more." });
    } finally {
      setSaving(false);
    }
  }

  const p = { f, set, files, setFile, errors, o, setOpt };
  const strength = strengthOf(base);
  const cover = Boolean(coverUrl);
  const current = SECTIONS.find((x) => x.id === section);
  const showBar = locked || saving || note !== null || changed[section].any;
  const preview = <PagePreview now={now} files={files} section={section} verified={verified} />;
  const gstLocked = Boolean(base.f.gstNumber.trim());
  const support = (
    <a href={supportHref(base.f.slug)} className="font-semibold text-primary-text underline underline-offset-4">
      Contact support
    </a>
  );

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <section
        aria-label="Your business"
        className="relative isolate flex flex-col gap-4 overflow-hidden rounded-[1.75rem] p-4 transition-colors duration-300 md:min-h-52 md:flex-row md:items-end md:justify-between md:gap-6 md:rounded-[2rem] md:p-8"
        style={{ backgroundColor: now.f.primaryColour, color: cover ? "#fff" : textOn(now.f.primaryColour) }}
      >
        {coverUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- owners' photos live in storage; next/image isn't set up for it */}
            <img src={coverUrl} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
            <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/50 to-black/25" />
          </>
        ) : (
          <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(70%_130%_at_90%_0%,rgb(255_255_255/0.22),transparent)]" />
        )}
        <div className="flex min-w-0 items-center gap-3.5 md:gap-6">
          <Avatar name={base.f.businessName} logo={logoUrl} colour="#ffffff" className="size-14 text-xl shadow-lg ring-3 ring-white/90 md:size-24 md:text-3xl md:ring-4" />
          <div className="flex min-w-0 flex-col items-start gap-1 md:gap-1.5">
            <h1 className="line-clamp-2 font-heading text-[1.375rem] leading-[1.1] md:line-clamp-3 md:text-[length:var(--text-hero)] md:leading-[1.05] font-bold tracking-[-0.02em] break-words">
              <span className="sr-only">Edit </span>
              {base.f.businessName}
            </h1>
            <p className="max-w-full truncate text-[13px] font-semibold opacity-90 md:text-[15px]">
              {HOST}/{base.f.slug}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[13px] font-semibold text-[#212738] md:px-3 md:py-1 md:text-sm">
              {verified ? <BadgeCheck className="size-4 text-[#168653]" aria-hidden="true" /> : <Clock className="size-4 text-[#a9680a]" aria-hidden="true" />}
              {verified ? "Verified" : biz.status === "suspended" ? "Suspended" : "Being checked by our team"}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving || !strength.next}
          onClick={() => strength.next && open(strength.next.section)}
          className="flex w-full items-center gap-3 rounded-2xl bg-white px-2.5 py-2 text-left text-[#212738] shadow-lg transition enabled:active:scale-[0.98] enabled:md:hover:-translate-y-0.5 md:w-auto md:max-w-xs md:shrink-0 md:gap-4 md:rounded-3xl md:p-3 md:pr-5"
        >
          <span className="relative flex size-11 shrink-0 items-center justify-center md:size-14">
            <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="28" cy="28" r="24" fill="none" strokeWidth="6" stroke="#eef0f6" />
              <circle cx="28" cy="28" r="24" fill="none" strokeWidth="6" strokeLinecap="round" stroke={strength.next ? "#ffc107" : "#168653"} pathLength={100} strokeDasharray={`${strength.score} 100`} className="transition-[stroke-dasharray] duration-700 ease-out" />
            </svg>
            <span className="text-xs font-extrabold md:text-sm">{strength.score}%</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-bold md:text-[15px]">{strength.next ? "Page strength" : "Your page is complete"}</span>
            {strength.next ? <span className="text-sm leading-snug font-semibold text-[#2f43d9]">{strength.next.label}</span> : null}
          </span>
          {strength.next ? <ChevronRight className="size-5 shrink-0 text-[#646b7e]" aria-hidden="true" /> : null}
        </button>
      </section>

      <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)_19rem] xl:gap-8">
        <nav aria-label="Parts of your page" className="studio-glass fixed inset-x-0 bottom-0 z-30 border-t bg-surface/90 px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:sticky md:top-16 md:bottom-auto md:z-20 md:-mx-6 md:border-t-0 md:bg-canvas/85 md:px-6 md:py-2 lg:top-22 lg:mx-0 lg:self-start lg:rounded-[1.75rem] lg:border lg:bg-surface lg:p-2 lg:backdrop-blur-none">
          <ul className="grid grid-cols-6 md:gap-2 lg:grid-cols-1 lg:gap-1">
            {SECTIONS.map(({ id, label, short, icon: Icon }) => {
              const active = section === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => open(id)}
                    aria-label={label}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-[background-color,color,scale] duration-150 active:scale-[0.94] md:min-h-16 md:gap-1 md:border md:text-sm lg:min-h-15 lg:flex-row lg:justify-start lg:gap-3 lg:border-transparent lg:px-2.5 lg:text-left lg:active:scale-[0.98]",
                      active ? "text-petspots-text md:border-petspots md:bg-petspots md:text-white lg:bg-selected lg:text-ink" : "text-ink-muted md:bg-surface md:text-ink md:hover:bg-surface-subtle",
                    )}
                  >
                    <span className={cn("flex shrink-0 items-center justify-center rounded-full transition-colors max-md:h-7 max-md:w-12 lg:size-10 lg:rounded-xl", active ? "max-md:bg-selected lg:bg-petspots lg:text-white" : "lg:bg-surface-subtle lg:text-ink-muted")}>
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 lg:flex-1">
                      <span className="block whitespace-nowrap lg:hidden">{short ?? label}</span>
                      <span className="hidden text-[15px] leading-tight lg:block">{label}</span>
                      <span className="hidden truncate text-[13px] leading-snug font-normal text-ink-muted lg:block">{summaryOf(id, base)}</span>
                    </span>
                    {changed[id].any ? (
                      <span className="size-2.5 shrink-0 rounded-full bg-zest ring-2 ring-surface motion-safe:animate-[pop-in_200ms_ease-out] absolute top-1 right-2.5 md:top-2 md:right-2 lg:static">
                        <span className="sr-only">Not saved yet</span>
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div ref={column} className="flex min-w-0 scroll-mt-20 flex-col gap-5 md:scroll-mt-40 lg:scroll-mt-22">
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="font-heading text-[length:var(--text-section)] leading-tight font-bold tracking-[-0.015em] text-ink">{current?.label}</h2>
            <button
              type="button"
              onClick={() => {
                setPhoneOpen(true);
                phone.current?.showModal();
              }}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border bg-surface px-4 text-[15px] font-semibold text-ink transition active:scale-[0.97] hover:bg-surface-subtle xl:hidden"
            >
              <Eye className="size-5" aria-hidden="true" />
              Preview
            </button>
          </div>
          {/* A disabled fieldset switches off every field inside it at once. */}
          <fieldset key={section} disabled={saving || locked} className="studio-fields min-w-0">
            <div ref={panel} className="flex flex-col gap-5 motion-safe:animate-[step-in_260ms_cubic-bezier(0.2,0.8,0.2,1)]">
              {section === "about" ? (
                <>
                  <Group title="Your story">
                    <DescriptionField {...p} />
                    <MoreFields o={o} set={setOpt} errors={errors} />
                  </Group>
                  <Group title="Pets">
                    <PetsField {...p} />
                  </Group>
                </>
              ) : null}

              {section === "look" ? (
                <>
                  <Group title="Photos">
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_14rem]">
                      <div className="flex min-w-0 flex-col gap-6">
                        <PhotoSlot label="Cover photo" path={f.coverPath} file={files.cover} onChange={(file) => setFile("cover", file)} shape="aspect-[2/1] w-full" />
                        <PhotoSlot label="Logo" path={f.logoPath} file={files.logo} onChange={(file) => setFile("logo", file)} shape="size-28" round />
                      </div>
                      <PhotoSlot label="Main photo" path={f.heroPath} file={files.hero} onChange={(file) => setFile("hero", file)} shape="aspect-[4/5] w-full max-w-72" />
                    </div>
                  </Group>
                  <Group title="Gallery">
                    <GalleryField id="gallery-photos" photos={o.gallery} onChange={(gallery) => setOpt({ gallery })} />
                  </Group>
                  <ColourFields {...p} />
                </>
              ) : null}

              {section === "offer" ? (
                <>
                  <StepOffer {...p} />
                  <Group title="More">
                    {offersServices(f.businessModel) ? (
                      <Field label="How do customers book?">
                        {({ describedBy }) => <ChoiceChips name="bookingModes" options={BOOKING_MODES} value={o.bookingModes} onChange={(bookingModes) => setOpt({ bookingModes })} describedBy={describedBy} />}
                      </Field>
                    ) : null}
                    {sellsProducts(f.businessModel) ? (
                      <Field label="Top brands you stock">
                        {({ id }) => <TextInput id={id} maxLength={LIMITS.addressMax} value={o.topBrands} placeholder="e.g. Royal Canin, Pedigree, Drools" onChange={(e) => setOpt({ topBrands: e.target.value })} />}
                      </Field>
                    ) : null}
                    {isVet(f) ? <Toggle checked={o.emergency} onChange={(emergency) => setOpt({ emergency })} label="We take emergency cases" /> : null}
                  </Group>
                </>
              ) : null}

              {section === "hours" ? (
                <>
                  <StepHours {...p} />
                  <HolidayFields o={o} set={setOpt} errors={errors} />
                </>
              ) : null}

              {section === "contact" ? (
                <>
                  <Group title="Contact">
                    <Field label="Business phone" required name="phone" error={errors.phone}>
                      {({ id, describedBy, invalid }) => (
                        <TextInput id={id} type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" maxLength={16} value={f.phone} onChange={(e) => set({ phone: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
                      )}
                    </Field>
                    <LockedValue label="Email" value={base.f.businessEmail} support={support} />
                  </Group>
                  <WhatsAppFields {...p} />
                </>
              ) : null}

              {section === "details" ? (
                <>
                  <BusinessFields {...p} />
                  <LocationFields {...p}>
                    <Group title="Address on your page">
                      <Toggle checked={o.hideExactAddress} onChange={(hideExactAddress) => setOpt({ hideExactAddress })} label="Hide my exact address" />
                    </Group>
                  </LocationFields>
                  <Group title="Owner and GST">
                    {biz.ownerNameHidden ? null : (
                      <Field label="Owner's full name" required name="ownerName" error={errors.ownerName}>
                        {({ id, describedBy, invalid }) => (
                          <TextInput id={id} autoComplete="name" maxLength={LIMITS.nameMax} value={f.ownerName} onChange={(e) => set({ ownerName: e.target.value })} aria-describedby={describedBy} aria-invalid={invalid} />
                        )}
                      </Field>
                    )}
                    {gstLocked ? (
                      <LockedValue label="GST number" value={base.f.gstNumber} support={support} />
                    ) : (
                      <Field label="Add your GST number" name="gstNumber" error={errors.gstNumber}>
                        {({ id, describedBy, invalid }) => (
                          <TextInput id={id} placeholder="e.g. 29ABCDE1234F1Z5" value={f.gstNumber} maxLength={15} autoCapitalize="characters" spellCheck={false} onChange={(e) => set({ gstNumber: e.target.value.toUpperCase() })} aria-describedby={describedBy} aria-invalid={invalid} className="font-mono uppercase" />
                        )}
                      </Field>
                    )}
                  </Group>
                </>
              ) : null}
            </div>
          </fieldset>

          <div className="pointer-events-none sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 md:bottom-4 flex min-h-16 items-end justify-center" role="status">
            {showBar ? (
              <div className="studio-glass pointer-events-auto flex w-full max-w-xl items-center gap-2 rounded-[1.75rem] border bg-surface-raised/85 p-2 pl-5 shadow-[0_24px_60px_-20px_rgb(33_39_56/0.55)] backdrop-blur-xl backdrop-saturate-150 motion-safe:animate-[bar-in_320ms_cubic-bezier(0.2,0.9,0.3,1)]">
                <p className={cn("flex min-h-12 min-w-0 flex-1 items-center gap-2 text-sm leading-snug font-semibold", note?.ok ? "text-success" : note ? "text-error" : "text-ink")}>
                  {locked ? (
                    <span>These details are locked while your business is suspended. {support}</span>
                  ) : note ? (
                    <>
                      {note.ok ? <CircleCheck className="size-5 shrink-0 motion-safe:animate-[pop-in_260ms_ease-out]" aria-hidden="true" /> : <CircleAlert className="size-5 shrink-0" aria-hidden="true" />}
                      <span>{note.text}</span>
                    </>
                  ) : (
                    "Unsaved changes"
                  )}
                </p>
                {!locked && changed[section].any ? (
                  <>
                    <Button type="button" variant="tertiary" onClick={discard} disabled={saving} className="rounded-full px-3 active:scale-[0.97] md:px-5">
                      Discard
                    </Button>
                    <Button type="button" onClick={ask} disabled={saving} className="min-w-24 rounded-full transition active:scale-[0.97] md:min-w-32">
                      {saving ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
                      {saving ? "Saving…" : "Save"}
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <aside aria-label="Live preview" className="hidden xl:block">
          <div className="sticky top-22 flex flex-col gap-3">
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-ink-muted">
              <span aria-hidden="true" className="size-2 rounded-full bg-success" />
              Live preview
            </p>
            {preview}
          </div>
        </aside>
      </div>

      <dialog ref={phone} aria-label="Preview of your page" onClose={() => setPhoneOpen(false)} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()} className="m-auto w-[21rem] max-w-[calc(100%-2rem)] bg-transparent p-1 backdrop:bg-[#171c2b]/70 backdrop:backdrop-blur-sm open:motion-safe:animate-[bar-in_280ms_cubic-bezier(0.2,0.8,0.2,1)]">
        <button type="button" onClick={() => phone.current?.close()} className="mx-auto mb-3 flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-[#212738]">
          <X className="size-5" aria-hidden="true" />
          Close
        </button>
        {phoneOpen ? preview : null}
      </dialog>

      <dialog ref={warning} aria-labelledby="badge-warning" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[2rem] border bg-surface p-7 text-center text-ink shadow-layer backdrop:bg-[#171c2b]/60 backdrop:backdrop-blur-sm open:motion-safe:animate-[bar-in_280ms_cubic-bezier(0.2,0.8,0.2,1)] md:p-9">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/business-template/verified-badge.svg" alt="" className="mx-auto mb-4 h-20 w-auto" />
        <h2 id="badge-warning" className="font-heading text-2xl font-bold tracking-tight">Save this change?</h2>
        <p className="mt-3 text-[15px] text-ink-muted">Your Verified badge will be removed until our team checks this.</p>
        <div className="mt-7 grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" className="rounded-full" onClick={() => warning.current?.close()}>Cancel</Button>
          <Button type="button" className="rounded-full" onClick={() => void save()}>Save anyway</Button>
        </div>
      </dialog>
    </div>
  );
}

function LockedValue({ label, value, support }: { label: string; value: string; support: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[15px] font-semibold text-ink">{label}</p>
      <p className="flex min-h-12 items-center gap-2 rounded-control border bg-surface-subtle px-3.5 py-2 text-base break-all text-ink">
        <Lock className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
        {value}
      </p>
      <p className="text-sm text-ink-muted">{support} to change this.</p>
    </div>
  );
}
