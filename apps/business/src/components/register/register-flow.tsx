"use client";

import { ArrowLeft, ArrowRight, BadgeCheck, Check, CircleAlert, Clock, Eye, Hammer, Link2, LoaderCircle, PartyPopper, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import {
  StepBrand,
  StepBusiness,
  StepHours,
  StepLocation,
  StepOffer,
  StepVerification,
} from "@/components/register/form-one-steps";
import { TouchContext } from "@/components/register/fields";
import { LivePreview } from "@/components/register/live-preview";
import { OptionalDetails } from "@/components/register/optional-details";
import { StepAccount } from "@/components/register/account-step";
import { ShopProgress } from "@/components/register/shop-progress";
import Link from "next/link";

import { Button, ButtonLink } from "@/components/ui";
import { site } from "@/config/business";
import { onSignedIn, PREVIEW_KEY, SAVING_CONNECTED, signedInEmail } from "@/lib/register/connection";
import { withoutUndefined } from "@/lib/register/load-public";
import { pickedPhoto, type RowPhoto } from "@/lib/register/row-photos";
import { loadLimits } from "@/lib/register/limits";
import { loadMyDraft, saveAccountPhone, saveDisplayName, SaveError, saveOptional, saveOwner, saveProducts, saveStep, startDraft, stepForMissing, submitBusiness, type Uploaded } from "@/lib/register/save";
import {
  emptyFiles,
  emptyFormOne,
  emptyOptional,
  isVet,
  offersServices,
  sellsProducts,
  slugify,
  STEP_IDS,
  validateOptional,
  validateProducts,
  validateStart,
  validateStep,
  type Errors,
  type FormFiles,
  type FormOne,
  type Optional,
  type StepId,
} from "@/lib/register/form-state";
import { CATEGORIES } from "@/lib/register/options";
import { cn } from "@/lib/utils";

// `minutes` is a rough guide per step for the "about N min left" line; id 0 is the account step shown before the business steps.
type ViewId = 0 | StepId;
const STEPS: { id: ViewId; title: string; lead: string; minutes: number }[] = [
  { id: 0, title: "Verification", lead: "Verify your email, then tell us who you are.", minutes: 1 },
  { id: 1, title: "Your business", lead: "What you do and your website address.", minutes: 2 },
  { id: 2, title: "Your brand", lead: "Photos and colours for your website.", minutes: 1 },
  { id: 3, title: "What you offer", lead: "Products, services and prices.", minutes: 2 },
  { id: 4, title: "Location", lead: "Where customers find you, and WhatsApp.", minutes: 1 },
  { id: 5, title: "Opening hours", lead: "The days customers can visit or reach you.", minutes: 1 },
  { id: 6, title: "Documents", lead: "For your Verified badge.", minutes: 2 },
];

const STEP_VIEWS = { 1: StepBusiness, 2: StepBrand, 3: StepOffer, 4: StepLocation, 5: StepHours, 6: StepVerification } as const;
const LAST_STEP = STEP_IDS[STEP_IDS.length - 1];

const DRAFT_KEY = "petspots-register-draft";
const HOST = site.url.replace(/^https?:\/\//, "");

// Preview only: a smaller JPEG copy as a data URL (fits browser storage); null if the image can't be read.
async function shrinkImage(file: File, maxWidth: number): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.82);
  } catch {
    return null;
  }
}

function cheerFor(step: StepId, slug: string): string | null {
  const lines: Partial<Record<StepId, string>> = {
    1: "You're verified! Now tell us about your business.",
    2: `Great start! Your address is ready: ${HOST}/${slug}`,
    3: "Looking good. Now tell pet owners what you offer.",
    4: "Halfway there! Where can customers find you?",
    5: "Nice! Now tell customers when you're open.",
    6: "Last step! Then your website goes live."
  };
  return lines[step] ?? null;
}

function welcomeBack(reason: string | null): string {
  return reason ? `Welcome back. Our team asked for a change: ${reason}` : "Welcome back! We picked up where you left off.";
}

type Stage = "form" | "optional" | "done";

// Typed answers survive a reload in this tab; files can't be kept and must be chosen again.
function loadDraft(): { f: FormOne; o: Optional; step: StepId } {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as { f?: Partial<FormOne>; o?: Partial<Optional>; step?: StepId };
      return { f: { ...emptyFormOne(), ...saved.f }, o: { ...emptyOptional(), ...saved.o }, step: Math.min(saved.step ?? 1, LAST_STEP) as StepId };
    }
  } catch {
    // A broken draft is ignored; the form starts empty.
  }
  return { f: emptyFormOne(), o: emptyOptional(), step: 1 };
}

// "Claim this page" on the landing page sends ?name= and ?type=; they only fill what's still empty.
function withClaim(draft: { f: FormOne; o: Optional; step: StepId }, query: URLSearchParams): { f: FormOne; o: Optional; step: StepId } {
  const name = (query.get("name") ?? "").trim().slice(0, 60);
  const category = CATEGORIES.find((c) => c.code === query.get("type"))?.code;
  const f = { ...draft.f };
  if (name && !f.businessName.trim()) {
    f.businessName = name;
    if (!f.slugEdited) f.slug = slugify(name);
  }
  if (category && f.categories.length === 0) {
    f.categories = [category];
    f.primaryCategory = category;
  }
  return { ...draft, f };
}

// Saved answers over typed ones, except that a draft saved before it had a name or category keeps what was just claimed.
function withSaved(prev: FormOne, saved: Partial<FormOne>): FormOne {
  const next = { ...prev, ...withoutUndefined(saved) };
  if (!next.businessName) Object.assign(next, { businessName: prev.businessName, slug: prev.slug, slugEdited: prev.slugEdited });
  if (next.categories.length === 0) Object.assign(next, { categories: prev.categories, primaryCategory: prev.primaryCategory });
  return next;
}

// Saved optional details come back, unless the owner already typed some in this tab.
function withSavedOptional(prev: Optional, saved: Optional): Optional {
  return JSON.stringify(prev) === JSON.stringify(emptyOptional()) ? saved : prev;
}

// Preview only: photos picked for services or products, kept as small text copies.
async function withPreviewPhotos<T extends RowPhoto>(rows: T[]): Promise<T[]> {
  return Promise.all(
    rows.map(async (row) => {
      const file = pickedPhoto(row.photoKey);
      // A video is too big to keep in the browser for the preview, so the preview page leaves it out.
      if (file?.type.startsWith("video/")) return { ...row, photoKey: undefined, photoPath: null };
      return { ...row, photoKey: undefined, photoPath: file ? await shrinkImage(file, 500) : (row.photoPath ?? null) };
    }),
  );
}

const subscribeNothing = () => () => {};

const OPEN_AFTER_SECONDS = 5;

// "Your website has been created", then the owner's website opens on its own (or straight away from the button).
function WebsiteCreated({ name, slug, email }: { name: string; slug: string; email: string }) {
  const router = useRouter();
  const [left, setLeft] = useState(OPEN_AFTER_SECONDS);
  const href = `/${slug}`;

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (left <= 0) router.push(href);
  }, [left, href, router]);

  return (
    <>
    <Confetti />
    <section aria-labelledby="done-title" className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 rounded-card border bg-surface p-6 text-center motion-safe:animate-[pop-in_350ms_ease-out] md:p-10">
      <span className="flex size-14 items-center justify-center rounded-full bg-selected text-primary-text">
        <PartyPopper className="size-7" aria-hidden="true" />
      </span>
      <h1 id="done-title" className="font-heading text-[28px] leading-tight font-semibold text-ink">
        Your website has been created
      </h1>
      <p className="text-[15px] text-ink-muted">
        {`${name.trim() || "Your business"} now has its own website, and it's live. Share the link with your customers. Our team is checking your documents; we'll email ${email.trim() || "you"} when you get the Verified badge.`}
      </p>
      <div className="w-full rounded-control bg-surface-subtle p-4 text-left">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Link2 className="size-4" aria-hidden="true" />
          Your website
        </p>
        <p className="mt-1 font-mono text-[15px] break-all text-primary-text">{`${site.url.replace(/^https?:\/\//, "")}/${slug}`}</p>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted">
          <Clock className="size-3.5" aria-hidden="true" />
          Live now · Verified badge after our team checks your documents
        </p>
      </div>
      <ButtonLink href={href}>
        Open my website
        <ArrowRight className="size-5" aria-hidden="true" />
      </ButtonLink>
      <p className="text-sm text-ink-muted" aria-live="polite">
        {left > 0 ? `Opening in ${left} second${left === 1 ? "" : "s"}…` : "Opening…"}
      </p>
    </section>
    </>
  );
}

const CONFETTI_COLOURS = ["#4056F4", "#F59E0B", "#22C55E", "#EC4899", "#06B6D4", "#8B5CF6"];

// A short, one-off celebration; hidden for people who prefer less motion.
function Confetti() {
  return (
    <div aria-hidden="true" className="confetti pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          className="absolute top-0 block h-3 w-2 rounded-[2px]"
          style={
            {
              left: `${(i * 37) % 100}%`,
              backgroundColor: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
              animation: `confetti-fall ${2.2 + (i % 5) * 0.35}s ease-in ${(i % 9) * 0.12}s 1 both`,
              "--drift": `${((i * 53) % 120) - 60}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function RegisterFlow() {
  // Renders only in the browser, so the saved draft is read before the first paint without a hydration mismatch.
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  if (!mounted) return <div className="min-h-[60vh]" aria-busy="true" />;
  return <Flow />;
}

function Flow() {
  // From the router, not window.location: coming from the landing page, the address bar updates only after this first render.
  const query = useSearchParams();
  const [initial] = useState(() => withClaim(loadDraft(), query));
  const [f, setF] = useState<FormOne>(initial.f);
  const [o, setO] = useState<Optional>(initial.o);
  const [files, setFiles] = useState<FormFiles>(emptyFiles);
  const [step, setStep] = useState<StepId>(initial.step);
  const [stage, setStage] = useState<Stage>("form");
  // After a failed Next or Submit, errors are worked out live from the answers, so each one clears as soon as it's fixed.
  const [showErrors, setShowErrors] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [termsProblem, setTermsProblem] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // A short encouraging line after each Next.
  const [cheer, setCheer] = useState<string | null>(null);
  // Set when the owner's new display name went to staff for approval (a sent-in business); shown on the next step.
  const [namePending, setNamePending] = useState(false);
  // Bumped when the server's limits differ from the built-in ones, so every counter and cap redraws.
  const [, setLimitsVersion] = useState(0);
  useEffect(() => {
    if (!SAVING_CONNECTED) return;
    let active = true;
    loadLimits().then((changed) => active && changed && setLimitsVersion((v) => v + 1));
    return () => {
      active = false;
    };
  }, []);
  const [previewOpen, setPreviewOpen] = useState(false);
  const closePreview = useCallback(() => setPreviewOpen(false), []);
  // Saving to the database: Next is busy while a step saves; a failed save shows its message above the step.
  const [saving, setSaving] = useState(false);
  const [saveProblem, setSaveProblem] = useState<{ message: string; missing: string[] } | null>(null);
  const uploaded = useRef<Uploaded>({ logo: null, cover: null, hero: null });
  // Step 1 (account: sign-in, owner, phone) comes first until it's complete; the stepper can reopen it later.
  const [onAccount, setOnAccount] = useState(() => Object.keys(validateStart(initial.f)).length > 0);
  const startDone = Object.keys(validateStart(f)).length === 0;
  const view: ViewId = onAccount ? 0 : step;

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ f, o, step }));
    } catch {
      // Storage full or blocked: the form still works, it just won't survive a reload.
    }
  }, [f, o, step]);

  const set = useCallback((patch: Partial<FormOne>) => setF((prev) => ({ ...prev, ...patch })), []);

  // Back from Google (or already signed in): the signed-in email is the verified business email; other answers stay.
  useEffect(() => {
    let active = true;
    void signedInEmail().then(async (email) => {
      if (!active || !email) return;
      set({ businessEmail: email, emailVerified: true });
      if (!SAVING_CONNECTED || initial.f.businessId) return;
      try {
        const draft = await loadMyDraft();
        if (!active || !draft) return;
        setF((prev) => ({ ...withSaved(prev, draft.f), businessEmail: email, emailVerified: true }));
        if (draft.o) setO((prev) => withSavedOptional(prev, draft.o!));
        setStep(draft.step);
        if (draft.f.ownerName && draft.f.phone) setOnAccount(false);
        setCheer(welcomeBack(draft.reason));
      } catch {
        // No saved draft could be read; the owner simply starts a new one.
      }
    });
    const stopListening = onSignedIn((email) => {
      if (active) set({ businessEmail: email, emailVerified: true });
    });
    return () => {
      active = false;
      stopListening();
    };
  }, [set, initial.f.businessId]);
  const setOpt = useCallback((patch: Partial<Optional>) => setO((prev) => ({ ...prev, ...patch })), []);
  const setFile = useCallback((key: keyof FormFiles, file: File | null) => setFiles((prev) => ({ ...prev, [key]: file })), []);

  // Fields the owner has already left on this step: their errors show straight away, the rest wait for Next.
  const [touched, setTouched] = useState<string[]>([]);
  const touch = useCallback((name: string) => setTouched((prev) => (prev.includes(name) ? prev : [...prev, name])), []);

  const allErrors: Errors = stage === "optional" ? validateOptional(o) : onAccount ? validateStart(f) : { ...validateStep(step, f), ...(step === 3 && sellsProducts(f.businessModel) ? validateProducts(o.products, true) : {}) };
  const errors: Errors = showErrors ? allErrors : Object.fromEntries(Object.entries(allErrors).filter(([k]) => stage === "form" && touched.includes(k)));
  const formContext = { touch, isOk: (name: string) => !(name in allErrors) };

  function focusFirstError() {
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>("[aria-invalid='true'], [role='alert']");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (el && el.getAttribute("aria-invalid") === "true") el.focus({ preventScroll: true });
    });
  }

  function goTo(next: ViewId, message: string | null = null) {
    setShowErrors(false);
    setTouched([]);
    setCheer(message);
    setNamePending(false);
    setOnAccount(next === 0);
    if (next !== 0) setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Leaving step 1: the draft is saved straight away, and the business steps continue where the owner left off.
  async function finishAccount() {
    if (Object.keys(validateStart(f)).length > 0) {
      setShowErrors(true);
      focusFirstError();
      return;
    }
    let to: StepId = f.businessId ? step : 1;
    let message = cheerFor(to, f.slug);
    if (SAVING_CONNECTED) {
      // Best effort throughout: if the draft can't be saved this early, the next step creates it as usual.
      void saveAccountPhone(f.phone).catch(() => undefined);
      // Same name the form shows: the typed display name, else the owner's first name.
      const nameSaved = saveDisplayName(f.displayName.trim() || f.ownerName.trim().split(/\s+/)[0] || "").catch(() => "unchanged" as const);
      setSaving(true);
      try {
        let businessId = f.businessId;
        if (!businessId) {
          const draft = await startDraft(f);
          businessId = draft.f.businessId ?? null;
          uploaded.current = { logo: null, cover: null, hero: null };
          // The name and phone just typed win over the saved ones.
          setF((prev) => ({ ...withSaved(prev, draft.f), ownerName: prev.ownerName, phone: prev.phone }));
          if (draft.resumed) {
            if (draft.o) setO((prev) => withSavedOptional(prev, draft.o!));
            to = draft.step;
            message = welcomeBack(draft.reason);
          }
        }
        if (businessId) await saveOwner(businessId, f);
      } catch (e) {
        console.warn("Early draft not saved:", e);
      } finally {
        setSaving(false);
      }
      goTo(to, message);
      if ((await nameSaved) === "pending") setNamePending(true);
      return;
    }
    goTo(to, message);
  }

  function failed(e: unknown) {
    if (!(e instanceof SaveError)) console.warn("Save failed:", e);
    const problem = e instanceof SaveError ? e : new SaveError(`Something went wrong on our side, and this step wasn't saved. Please try again. If it keeps happening, email us at ${site.reportEmail}.`);
    setSaveProblem({ message: problem.message, missing: problem.missing });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function next() {
    const productProblems = step === 3 && sellsProducts(f.businessModel) ? validateProducts(o.products, true) : {};
    if (Object.keys(validateStep(step, f)).length > 0 || Object.keys(productProblems).length > 0) {
      setShowErrors(true);
      focusFirstError();
      return;
    }
    setSaveProblem(null);
    let slug = f.slug;
    if (SAVING_CONNECTED) {
      setSaving(true);
      try {
        const patch = await saveStep(step, f, files, uploaded.current);
        set(patch);
        slug = patch.slug ?? slug;
        const businessId = patch.businessId ?? f.businessId;
        if (step === 3 && businessId && sellsProducts(f.businessModel)) await saveProducts(businessId, o.products);
      } catch (e) {
        failed(e);
        return;
      } finally {
        setSaving(false);
      }
    }
    const to = (step + 1) as StepId;
    goTo(to, cheerFor(to, slug));
  }

  // Submit re-checks every step (an earlier answer may have changed) and the Terms box; the website goes live, documents go to review.
  async function submit() {
    if (!startDone) {
      goTo(0);
      setShowErrors(true);
      return;
    }
    for (const s of STEP_IDS) {
      const productProblems = s === 3 && sellsProducts(f.businessModel) ? validateProducts(o.products, true) : {};
      if (Object.keys(validateStep(s, f)).length > 0 || Object.keys(productProblems).length > 0) {
        if (s !== step) setStep(s);
        setShowErrors(true);
        focusFirstError();
        return;
      }
    }
    if (!accepted) {
      setTermsProblem(true);
      return;
    }
    setSaveProblem(null);
    setSubmitting(true);
    if (SAVING_CONNECTED) {
      try {
        const patch = await saveStep(step, f, files, uploaded.current);
        set(patch);
        await submitBusiness({ ...f, ...patch }, files);
      } catch (e) {
        setSubmitting(false);
        if (e instanceof SaveError && e.missing.length > 0) setStep(stepForMissing(e.missing));
        failed(e);
        return;
      }
    } else {
      await new Promise((r) => setTimeout(r, 600));
    }
    setSubmitting(false);
    setStage("optional");
    setShowErrors(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function finishOptional(skip: boolean) {
    if (!skip && Object.keys(validateOptional(o)).length > 0) {
      setShowErrors(true);
      focusFirstError();
      return;
    }
    if (SAVING_CONNECTED) {
      if (!skip) {
        setSaving(true);
        try {
          const gallery = await saveOptional(f, o, files);
          setO((prev) => ({ ...prev, gallery }));
        } catch (e) {
          failed(e);
          return;
        } finally {
          setSaving(false);
        }
      }
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // Nothing to clear.
      }
      setStage("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    // Preview: the website page reads this copy until saving is connected; skipped details are not kept.
    // Photos are shrunk and kept as text in this browser, so they still show after a refresh or in a new tab.
    const media = {
      logo: files.logo ? await shrinkImage(files.logo, 320) : null,
      cover: files.cover ? await shrinkImage(files.cover, 1600) : null,
      hero: files.hero ? await shrinkImage(files.hero, 900) : null,
    };
    const preview = { f: { ...f, services: await withPreviewPhotos(f.services) }, o: skip ? emptyOptional() : { ...o, products: await withPreviewPhotos(o.products), gallery: await withPreviewPhotos(o.gallery) } };
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...preview, media }));
    } catch {
      // Photos too big for the browser's storage: keep the page without them.
      try {
        localStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...preview, media: { logo: null, cover: null, hero: null } }));
      } catch {
        // Without storage the preview website can't show the details; registration itself is unaffected.
      }
    }
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      // Nothing to clear.
    }
    setStage("done");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const meta = STEPS[view];
  const minutesLeft = STEPS.filter((s) => s.id >= view).reduce((sum, s) => sum + s.minutes, 0);

  if (stage === "done") {
    return <WebsiteCreated name={f.businessName} slug={f.slug} email={f.businessEmail} />;
  }

  if (stage === "optional") {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <div role="status" className="flex items-start gap-3 rounded-card border border-success/40 bg-success/10 p-4">
          <BadgeCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
          <div>
            <p className="text-[15px] font-semibold text-ink">Submitted. Your documents are with our team.</p>
            <p className="text-sm text-ink-muted">Add more details to your website below, or skip for now.</p>
          </div>
        </div>
        <header>
          <h1 className="font-heading text-[28px] leading-tight font-semibold text-ink">Optional details</h1>
        </header>
        {saveProblem ? <SaveProblem problem={saveProblem} /> : null}
        <OptionalDetails
          o={o}
          set={setOpt}
          files={files}
          setFile={setFile}
          errors={errors}
          showProducts={sellsProducts(f.businessModel)}
          showServices={offersServices(f.businessModel)}
          showEmergency={isVet(f)}
        />
        <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" className="h-13 rounded-2xl border-2 px-6 text-base" onClick={() => void finishOptional(true)}>
            Skip for now
          </Button>
          <Button type="button" className="h-13 rounded-2xl px-7 text-base shadow-[0_14px_30px_-14px_rgb(64_86_244/0.9)]" onClick={() => void finishOptional(false)} disabled={saving}>
            Save details
          </Button>
        </div>
      </div>
    );
  }

  const StepView = STEP_VIEWS[step];
  const errorCount = Object.keys(errors).length;

  return (
    <div className={cn("mx-auto grid w-full max-w-6xl grid-cols-1 gap-10", !onAccount && "lg:grid-cols-[minmax(0,1fr)_320px]")}>
      <div className="flex min-w-0 flex-col gap-6">
      <header className="relative overflow-hidden rounded-[2rem] bg-[#212738] px-4 pt-4 pb-4 text-white shadow-[0_34px_70px_-30px_rgb(33_39_56/0.85)] ring-1 ring-white/10 md:px-7 md:pt-5 [&_:focus-visible]:outline-white">
        <span aria-hidden="true" className="absolute -right-12 -bottom-20 size-64 rounded-full bg-petspots/35 blur-2xl" />
        <div className="relative grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-4 md:grid-cols-[5.5rem_minmax(0,1fr)] md:gap-6">
          <ShopProgress progress={(view + 1) / STEPS.length} name={f.businessName} />
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[13px] font-bold">
              <Hammer className="size-3.5" aria-hidden="true" />
              {Math.round(((view + 1) / STEPS.length) * 100)}% built
            </p>
            <h1 className="mt-1.5 font-heading text-[21px] leading-tight font-semibold text-balance md:text-[28px]">Create your free PetSpots page</h1>
            <p className="mt-1 hidden text-[15px] text-[#dfe4ff] md:block">Watch your shop come together as you go. Every step is saved automatically.</p>
          </div>
        </div>

        <nav aria-label="Registration steps" className="relative mt-4">
          <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-semibold text-[#dfe4ff]" aria-live="polite">
            <span>
              Step {view + 1} of {STEPS.length} · <span className="text-white">{meta.title}</span>
            </span>
            <span className="flex items-center gap-3 font-normal">
              <span className="hidden items-center gap-1 sm:inline-flex">
                <Check className="size-3.5" aria-hidden="true" />
                Saved automatically
              </span>
              {`About ${minutesLeft} min left`}
            </span>
          </p>
          {/* Numbered circles joined by a line that fills as steps are finished; finished steps can be reopened. */}
          <ol className="mt-1 flex items-center md:pb-5">
            {STEPS.map((s, i) => {
              const done = s.id < view;
              const current = s.id === view;
              return (
                <li key={s.id} className={cn("flex items-center", i < STEPS.length - 1 && "flex-1")}>
                  <button
                    type="button"
                    disabled={!done}
                    onClick={() => goTo(s.id)}
                    aria-current={current ? "step" : undefined}
                    title={done ? `Back to ${s.title}` : undefined}
                    className={cn(
                      "relative flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all duration-300",
                      done && "cursor-pointer border-white bg-white text-[#2a3bc4] hover:scale-110 hover:shadow-md active:scale-95",
                      current && "cursor-default border-zest bg-zest text-[#212738] ring-4 ring-white/30",
                      !done && !current && "cursor-not-allowed border-white/35 bg-transparent text-white/70",
                    )}
                  >
                    {done ? <Check className="size-4 motion-safe:animate-[pop-in_250ms_ease-out]" aria-hidden="true" /> : <span aria-hidden="true">{s.id + 1}</span>}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-full mt-1.5 hidden whitespace-nowrap text-[11px] font-semibold md:block",
                        i === 0 ? "left-0" : i === STEPS.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2",
                        current ? "text-white" : done ? "text-[#dfe4ff]" : "text-white/60",
                      )}
                    >
                      {s.title}
                    </span>
                    <span className="sr-only">{`Step ${s.id + 1}: ${s.title}${done ? ", completed, go back" : current ? ", current" : ""}`}</span>
                  </button>
                  {i < STEPS.length - 1 ? (
                    <span className="mx-1 h-1 flex-1 overflow-hidden rounded-full bg-white/25 sm:mx-2" aria-hidden="true">
                      <span className={cn("block h-full rounded-full bg-white transition-all duration-500 ease-out", done ? "w-full" : "w-0")} />
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      {cheer ? (
        <p role="status" className="relative -mt-2 ml-6 flex items-center gap-2 self-start rounded-2xl rounded-tl-sm bg-zest px-4 py-3 text-[15px] font-semibold break-words text-[#212738] shadow-[0_12px_26px_-16px_rgb(33_39_56/0.6)] motion-safe:animate-[step-in_300ms_ease-out] md:ml-10">
          <PartyPopper className="size-5 shrink-0" aria-hidden="true" />
          {cheer}
        </p>
      ) : null}

      {namePending ? (
        <p role="status" className="flex items-start gap-2.5 rounded-2xl bg-surface px-4 py-3 text-[15px] text-ink ring-1 ring-line">
          <Clock className="mt-0.5 size-5 shrink-0 text-ink-muted" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Your new name is waiting for review.</strong> Pet parents see your old name until our team approves it.
          </span>
        </p>
      ) : null}

      <div key={view} className="flex flex-col gap-6 motion-safe:animate-[step-in_300ms_ease-out]">
      <div className={cn(onAccount && "sr-only")}>
        <h2 className="font-heading text-2xl font-semibold text-ink md:text-[1.75rem]">{meta.title}</h2>
        <p className="mt-1 text-[15px] text-ink-muted">
          {meta.lead} <span className="text-sm whitespace-nowrap">(<span className="font-semibold text-error">*</span> required)</span>
        </p>
      </div>

      {saveProblem ? <SaveProblem problem={saveProblem} /> : null}

      {showErrors && errorCount > 0 ? (
        <p role="alert" className="flex items-start gap-2 rounded-control border border-error/40 bg-error/10 p-3 text-sm font-semibold text-ink">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
          {errorCount === 1 ? "One thing needs fixing before you continue." : `${errorCount} things need fixing before you continue.`}
        </p>
      ) : null}

      <TouchContext.Provider value={formContext}>
        {onAccount ? <StepAccount f={f} set={set} errors={errors} /> : <StepView f={f} set={set} files={files} setFile={setFile} errors={errors} o={o} setOpt={setOpt} />}
      </TouchContext.Provider>
      </div>

      {view === LAST_STEP ? (
        <div className="flex flex-col gap-2">
          <label className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border-2 bg-surface p-4 transition-colors md:p-5", accepted ? "border-petspots bg-selected" : "border-line hover:border-petspots-text", termsProblem && !accepted && "border-error")}>
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => {
                setAccepted(e.target.checked);
                setTermsProblem(false);
              }}
              aria-invalid={termsProblem && !accepted}
              className="mt-1 size-5 shrink-0 accent-primary"
            />
            <span className="text-[15px] text-ink">
              I accept the{" "}
              <a href={site.termsUrl} target="_blank" rel="noreferrer" className="font-semibold text-primary-text underline underline-offset-4">
                Terms
              </a>{" "}
              and{" "}
              <a href={site.privacyUrl} target="_blank" rel="noreferrer" className="font-semibold text-primary-text underline underline-offset-4">
                Privacy Policy
              </a>
              , and confirm these details are accurate.
            </span>
          </label>
          {termsProblem && !accepted ? (
            <p role="alert" className="flex items-center gap-1.5 text-sm font-semibold text-error">
              <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
              Accept the Terms and Privacy Policy to submit.
            </p>
          ) : null}
        </div>
      ) : null}

      {onAccount && !startDone ? (
        <p className="-mb-3 text-sm text-ink-muted sm:text-right">Verify your email and add your name and phone to continue.</p>
      ) : null}
      <div className="hidden gap-3 border-t pt-6 lg:flex lg:justify-between">
        {view > 0 ? (
          <Button type="button" variant="secondary" className="h-13 rounded-2xl border-2 px-6 text-base" onClick={() => goTo((view - 1) as ViewId)}>
            <ArrowLeft className="size-5" aria-hidden="true" />
            Back
          </Button>
        ) : (
          <ButtonLink href="/" variant="secondary" className="h-13 rounded-2xl border-2 px-6 text-base">
            Cancel
          </ButtonLink>
        )}
        {view < LAST_STEP ? (
          <Button type="button" className="h-13 rounded-2xl px-7 text-base shadow-[0_14px_30px_-14px_rgb(64_86_244/0.9)]" onClick={() => void (onAccount ? finishAccount() : next())} disabled={saving || (onAccount && !startDone)}>
            {saving ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
            {saving ? "Saving…" : `Next: ${STEPS[onAccount ? step : view + 1].title}`}
            <ArrowRight className="size-5" aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" className="h-13 rounded-2xl px-7 text-base shadow-[0_14px_30px_-14px_rgb(64_86_244/0.9)]" onClick={() => void submit()} disabled={submitting}>
            {submitting ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
            {submitting ? "Submitting…" : "Submit"}
          </Button>
        )}
      </div>
      {/* Phones and tablets: Back, Preview and Next float at the bottom, so moving on never needs a scroll. */}
      <div className="h-20 lg:hidden" aria-hidden="true" />
      <nav aria-label="Form navigation" className="fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-xl items-center gap-2 rounded-full bg-petspots p-1.5 shadow-[0_18px_40px_-12px_rgb(64_86_244/0.75)] ring-1 ring-white/20 lg:hidden [&_:focus-visible]:outline-white">
        {view > 0 ? (
          <button type="button" onClick={() => goTo((view - 1) as ViewId)} className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-white hover:bg-white/10 active:scale-95">
            <ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
            Back
          </button>
        ) : (
          <Link href="/" className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-white hover:bg-white/10 active:scale-95">
            <X className="size-5 shrink-0" aria-hidden="true" />
            Cancel
          </Link>
        )}
        {onAccount ? null : (
          <button type="button" onClick={() => setPreviewOpen(true)} className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-white/15 px-3 text-[15px] font-semibold text-white hover:bg-white/20 active:scale-95">
            <Eye className="size-5 shrink-0" aria-hidden="true" />
            Preview
          </button>
        )}
        {view < LAST_STEP ? (
          <button type="button" onClick={() => void (onAccount ? finishAccount() : next())} disabled={saving || (onAccount && !startDone)} className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-3 text-[15px] font-bold text-petspots-text shadow-sm active:scale-95 disabled:opacity-50">
            {saving ? <LoaderCircle className="size-5 shrink-0 animate-spin" aria-hidden="true" /> : null}
            {saving ? "Saving…" : "Next"}
            {saving ? null : <ArrowRight className="size-5 shrink-0" aria-hidden="true" />}
          </button>
        ) : (
          <button type="button" onClick={() => void submit()} disabled={submitting} className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-3 text-[15px] font-bold text-petspots-text shadow-sm active:scale-95 disabled:opacity-50">
            {submitting ? <LoaderCircle className="size-5 shrink-0 animate-spin" aria-hidden="true" /> : null}
            {submitting ? "Submitting…" : "Submit"}
          </button>
        )}
      </nav>
      </div>
      {onAccount ? null : <LivePreview f={f} files={files} open={previewOpen} onClose={closePreview} />}
    </div>
  );
}

// A save that failed: what happened, and for Submit, the list of what's still missing.
function SaveProblem({ problem }: { problem: { message: string; missing: string[] } }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-control border border-error/40 bg-error/10 p-3 text-sm text-ink">
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
      <div>
        <p className="font-semibold">{problem.message}</p>
        {problem.missing.length > 0 ? (
          <ul className="mt-1 list-disc pl-5">
            {problem.missing.map((m) => (
              <li key={m}>{m.replace(/_/g, " ")}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
