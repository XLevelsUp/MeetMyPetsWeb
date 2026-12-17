"use client";

import { ArrowLeft, ArrowRight, BadgeCheck, Check, CircleAlert, Clock, Link2, LoaderCircle, PartyPopper } from "lucide-react";
import { useRouter } from "next/navigation";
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
import { Button, ButtonLink } from "@/components/ui";
import { site } from "@/config/business";
import { onSignedIn, PREVIEW_KEY, SAVING_CONNECTED, signedInEmail } from "@/lib/register/connection";
import { withoutUndefined } from "@/lib/register/load-public";
import { loadMyDraft, saveAccountPhone, SaveError, saveOptional, saveOwner, saveStep, startDraft, stepForMissing, submitBusiness, type Uploaded } from "@/lib/register/save";
import {
  emptyFiles,
  emptyFormOne,
  emptyOptional,
  isVet,
  offersServices,
  sellsProducts,
  STEP_IDS,
  validateOptional,
  validateStart,
  validateStep,
  type Errors,
  type FormFiles,
  type FormOne,
  type Optional,
  type StepId,
} from "@/lib/register/form-state";
import { cn } from "@/lib/utils";

// `minutes` is a rough guide per step for the "about N min left" line; id 0 is the account step shown before the business steps.
type ViewId = 0 | StepId;
const STEPS: { id: ViewId; title: string; lead: string; minutes: number }[] = [
  { id: 0, title: "Verification", lead: "Verify your email, then tell us who you are.", minutes: 1 },
  { id: 1, title: "Your business", lead: "What you do and your website address.", minutes: 2 },
  { id: 2, title: "Your brand", lead: "Photos and colours for your website.", minutes: 1 },
  { id: 3, title: "What you offer", lead: "Products, services and prices.", minutes: 2 },
  { id: 4, title: "Location", lead: "Where customers find you, and WhatsApp.", minutes: 1 },
  { id: 5, title: "Opening hours", lead: "We've filled in common hours.", minutes: 1 },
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
    5: "Nice! We've filled in common hours for you.",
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
  const [initial] = useState(loadDraft);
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
  // Saving to the database: Next is busy while a step saves; a failed save shows its message above the step.
  const [saving, setSaving] = useState(false);
  const [saveProblem, setSaveProblem] = useState<{ message: string; missing: string[] } | null>(null);
  const uploaded = useRef<Uploaded>({ logo: null, cover: null });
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
        setF((prev) => ({ ...prev, ...withoutUndefined(draft.f), businessEmail: email, emailVerified: true }));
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

  const allErrors: Errors = stage === "optional" ? validateOptional(o) : onAccount ? validateStart(f) : validateStep(step, f);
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
      setSaving(true);
      try {
        let businessId = f.businessId;
        if (!businessId) {
          const draft = await startDraft(f);
          businessId = draft.f.businessId ?? null;
          uploaded.current = { logo: null, cover: null };
          // The name and phone just typed win over the saved ones.
          setF((prev) => ({ ...prev, ...withoutUndefined(draft.f), ownerName: prev.ownerName, phone: prev.phone }));
          if (draft.resumed) {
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
    if (Object.keys(validateStep(step, f)).length > 0) {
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
      if (Object.keys(validateStep(s, f)).length > 0) {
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
          await saveOptional(f, o, files);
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
    };
    const preview = { f, o: skip ? emptyOptional() : o };
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...preview, media }));
    } catch {
      // Photos too big for the browser's storage: keep the page without them.
      try {
        localStorage.setItem(PREVIEW_KEY, JSON.stringify({ ...preview, media: { logo: null, cover: null } }));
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
          f={f}
          setOne={set}
          files={files}
          setFile={setFile}
          errors={errors}
          showProducts={sellsProducts(f.businessModel)}
          showServices={offersServices(f.businessModel)}
          showEmergency={isVet(f)}
        />
        <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={() => void finishOptional(true)}>
            Skip for now
          </Button>
          <Button type="button" onClick={() => void finishOptional(false)} disabled={saving}>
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
      <header className="flex flex-col gap-4">
        <div>
          <h1 className="font-heading text-[28px] leading-tight font-semibold text-ink md:text-[32px]">Register your business</h1>
        </div>

        <nav aria-label="Registration steps">
          <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-semibold text-ink-muted" aria-live="polite">
            <span>
              Step {view + 1} of {STEPS.length} · <span className="text-ink">{meta.title}</span>
            </span>
            <span className="flex items-center gap-3 font-normal">
              <span className="hidden items-center gap-1 text-success sm:inline-flex">
                <Check className="size-3.5" aria-hidden="true" />
                Saved automatically
              </span>
              {`About ${minutesLeft} min left`}
            </span>
          </p>
          {/* Numbered circles joined by a line that fills as steps are finished; finished steps can be reopened. */}
          <ol className="mt-1 flex items-center md:pb-6">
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
                      done && "cursor-pointer border-primary bg-primary text-on-primary hover:scale-110 hover:shadow-md active:scale-95",
                      current && "cursor-default border-primary bg-selected text-primary-text ring-4 ring-primary/15",
                      !done && !current && "cursor-not-allowed border-line bg-surface text-ink-faint",
                    )}
                  >
                    {done ? <Check className="size-4 motion-safe:animate-[pop-in_250ms_ease-out]" aria-hidden="true" /> : <span aria-hidden="true">{s.id + 1}</span>}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute top-full mt-1.5 hidden whitespace-nowrap text-[11px] font-semibold md:block",
                        i === 0 ? "left-0" : i === STEPS.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2",
                        current ? "text-ink" : done ? "text-ink-muted" : "text-ink-faint",
                      )}
                    >
                      {s.title}
                    </span>
                    <span className="sr-only">{`Step ${s.id + 1}: ${s.title}${done ? ", completed, go back" : current ? ", current" : ""}`}</span>
                  </button>
                  {i < STEPS.length - 1 ? (
                    <span className="mx-1 h-1 flex-1 overflow-hidden rounded-full bg-line sm:mx-2" aria-hidden="true">
                      <span className={cn("block h-full rounded-full bg-primary transition-all duration-500 ease-out", done ? "w-full" : "w-0")} />
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      {cheer ? (
        <p role="status" className="flex items-center gap-2 rounded-control border border-success/30 bg-success/10 px-4 py-3 text-[15px] font-semibold break-all text-ink motion-safe:animate-[step-in_300ms_ease-out]">
          <PartyPopper className="size-5 shrink-0 text-success" aria-hidden="true" />
          {cheer}
        </p>
      ) : null}

      <div key={view} className="flex flex-col gap-6 motion-safe:animate-[step-in_300ms_ease-out]">
      <div className={cn(onAccount && "sr-only")}>
        <h2 className="font-heading text-xl font-semibold text-ink md:text-2xl">{meta.title}</h2>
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
        {onAccount ? <StepAccount f={f} set={set} errors={errors} /> : <StepView f={f} set={set} files={files} setFile={setFile} errors={errors} />}
      </TouchContext.Provider>
      </div>

      {view === LAST_STEP ? (
        <div className="flex flex-col gap-2">
          <label className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-card border bg-surface p-4", termsProblem && !accepted && "border-error")}>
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
      <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-between">
        {view > 0 ? (
          <Button type="button" variant="secondary" onClick={() => goTo((view - 1) as ViewId)}>
            <ArrowLeft className="size-5" aria-hidden="true" />
            Back
          </Button>
        ) : (
          <ButtonLink href="/" variant="secondary">
            Cancel
          </ButtonLink>
        )}
        {view < LAST_STEP ? (
          <Button type="button" onClick={() => void (onAccount ? finishAccount() : next())} disabled={saving || (onAccount && !startDone)}>
            {saving ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
            {saving ? "Saving…" : `Next: ${STEPS[onAccount ? step : view + 1].title}`}
            <ArrowRight className="size-5" aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" onClick={() => void submit()} disabled={submitting}>
            {submitting ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
            {submitting ? "Submitting…" : "Submit"}
          </Button>
        )}
      </div>
      </div>
      {onAccount ? null : <LivePreview f={f} files={files} />}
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
