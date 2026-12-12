"use client";

import { CircleAlert, CircleCheck, FileText, ImagePlus, Upload, X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

// Form building blocks (guidelines §06): labels above fields, 48px controls, 12px radius, errors with an icon + text.

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 flex items-start gap-1.5 text-sm font-semibold text-error">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

// From the form: `touch` lets a field show its error once the owner leaves it; `isOk` says it's filled in correctly.
export const TouchContext = createContext<{ touch: (name: string) => void; isOk: (name: string) => boolean } | null>(null);

export function OkMark() {
  return (
    <span className="ml-2 inline-flex translate-y-0.5 items-center gap-1 text-xs font-semibold text-success motion-safe:animate-[pop-in_200ms_ease-out]">
      <CircleCheck className="size-4" aria-hidden="true" />
      <span className="sr-only">done</span>
    </span>
  );
}

export function RequiredMark() {
  return (
    <>
      <span aria-hidden="true" className="ml-0.5 text-error">
        *
      </span>
      <span className="sr-only"> (required)</span>
    </>
  );
}

export function Field({
  label,
  hint,
  error,
  optional,
  required,
  name,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  required?: boolean;
  name?: string;
  htmlFor?: string;
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => React.ReactNode;
}) {
  const auto = useId();
  const form = useContext(TouchContext);
  const id = htmlFor ?? auto;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col" onBlur={name && form ? () => form.touch(name) : undefined}>
      <label htmlFor={id} className="text-[15px] font-semibold text-ink">
        {label}
        {required ? <RequiredMark /> : null}
        {required && name && form?.isOk(name) ? <OkMark /> : null}
        {optional ? <span className="ml-1.5 text-sm font-normal text-ink-muted">(recommended)</span> : null}
      </label>
      {hint ? (
        <p id={hintId} className="mt-1 text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      <div className="mt-2">{children({ id, describedBy, invalid: Boolean(error) })}</div>
      <FieldError id={errorId} message={error} />
    </div>
  );
}

const control =
  "w-full rounded-control border bg-surface px-3.5 text-base text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary-text aria-invalid:border-error";

export function TextInput(props: React.ComponentProps<"input">) {
  return <input {...props} className={cn(control, "h-12", props.className)} />;
}

// The counter guides: grey while short, green once the length is right, red when too long.
export function TextArea({ min, max, value, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { min?: number; max?: number; value: string }) {
  const n = value.trim().length;
  const good = max !== undefined && n <= max && n >= (min ?? 1);
  const status = max !== undefined && n > max ? "Too long" : good ? "Good length" : min && n > 0 ? `${min - n} more to go` : null;
  return (
    <div>
      <textarea {...props} value={value} className={cn(control, "min-h-36 py-3 leading-relaxed", props.className)} />
      {max ? (
        <div className="mt-1.5 flex flex-col gap-1">
          {min ? (
            <span className="h-1 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
              <span
                className={cn("block h-full rounded-full transition-all duration-300", n > max ? "bg-error" : good ? "bg-success" : "bg-primary")}
                style={{ width: `${Math.min(100, (n / min) * 100)}%` }}
              />
            </span>
          ) : null}
          <p className={cn("flex justify-between text-xs", n > max ? "font-semibold text-error" : good ? "font-semibold text-success" : "text-ink-muted")} aria-live="polite">
            <span className="inline-flex items-center gap-1">
              {good ? <CircleCheck className="size-3.5" aria-hidden="true" /> : null}
              {status}
            </span>
            <span>
              {n} / {max}
            </span>
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function Select({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cn(control, "h-12 appearance-auto", props.className)}>
      {children}
    </select>
  );
}

// Multi- or single-choice pills; a real checkbox/radio underneath, so keyboard and screen readers work as usual.
export function ChoiceChips({
  name,
  options,
  value,
  onChange,
  multiple = true,
  describedBy,
  invalid,
}: {
  name: string;
  options: readonly { code: string; name: string; hint?: string }[];
  value: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
  describedBy?: string;
  invalid?: boolean;
}) {
  return (
    <div role="group" aria-describedby={describedBy} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const checked = value.includes(o.code);
        return (
          <label
            key={o.code}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border px-3.5 py-2 text-[15px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary-text",
              checked ? "border-primary-text bg-selected text-ink" : "bg-surface text-ink hover:bg-surface-subtle",
              invalid && !checked && "border-error/60",
            )}
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={o.code}
              checked={checked}
              onChange={() => onChange(multiple ? (checked ? value.filter((v) => v !== o.code) : [...value, o.code]) : [o.code])}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={cn(
                "flex size-4 shrink-0 items-center justify-center border-2",
                multiple ? "rounded-[4px]" : "rounded-full",
                checked ? "border-primary bg-primary" : "border-ink-faint",
              )}
            >
              {checked ? <span className={cn("bg-on-primary", multiple ? "size-1.5 rounded-[1px]" : "size-1.5 rounded-full")} /> : null}
            </span>
            <span className="flex flex-col">
              {o.name}
              {o.hint ? <span className="text-xs font-normal text-ink-muted">{o.hint}</span> : null}
            </span>
          </label>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-text",
          checked ? "bg-primary" : "bg-ink-faint/50",
        )}
      >
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-5.5" : "translate-x-0.5")} />
      </span>
      <span className="flex flex-col">
        <span className="text-[15px] font-semibold text-ink">{label}</span>
        {hint ? <span className="text-sm text-ink-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

// Upload with preview, Replace and Remove (guidelines §10). `check` returns a plain problem or null.
export function FileField({
  id,
  kind,
  file,
  onChange,
  check,
  accept,
  requirements,
  invalid,
  describedBy,
}: {
  id: string;
  kind: "image" | "document";
  file: File | null;
  onChange: (f: File | null) => void;
  check: (f: File) => string | null;
  accept: string;
  requirements: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const preview = useMemo(() => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file]);

  // The preview URL holds the file in memory; release it when the file changes or the field goes away.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function pick(f: File | undefined) {
    if (!f) return;
    const p = check(f);
    setProblem(p);
    if (!p) onChange(f);
  }

  return (
    <div>
      {file ? (
        <div className="flex items-center gap-3 rounded-control border bg-surface p-3">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved file; next/image cannot optimise blob: URLs.
            <img src={preview} alt="" className="size-14 shrink-0 rounded-sm object-cover" />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-sm bg-surface-subtle text-ink-muted">
              <FileText className="size-6" aria-hidden="true" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold text-ink">{file.name}</span>
            <span className="block text-xs text-ink-muted">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
          </span>
          <label className="inline-flex h-11 cursor-pointer items-center rounded-control px-3 text-sm font-semibold text-primary-text hover:bg-selected has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary-text">
            Replace
            <input type="file" accept={accept} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`Remove ${file.name}`}
            className="flex size-11 items-center justify-center rounded-control text-ink-muted hover:bg-surface-subtle hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border-2 border-dashed bg-surface px-4 py-5 text-center transition-colors hover:bg-surface-subtle has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary-text",
            invalid && "border-error/70",
            dragging && "border-primary-text bg-selected",
          )}
        >
          {kind === "image" ? <ImagePlus className="size-6 text-primary-text" aria-hidden="true" /> : <Upload className="size-6 text-primary-text" aria-hidden="true" />}
          <span className="text-[15px] font-semibold text-ink">{dragging ? "Drop it here" : kind === "image" ? "Add photo" : "Upload file"}</span>
          <span className="hidden text-xs text-ink-muted md:block">or drag and drop</span>
          <span className="text-xs text-ink-muted">{requirements}</span>
          <input id={id} type="file" accept={accept} aria-describedby={describedBy} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      )}
      <FieldError id={`${id}-problem`} message={problem ?? undefined} />
    </div>
  );
}
