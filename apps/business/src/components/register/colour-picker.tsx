"use client";

import { Check, ChevronDown, MessageCircle, Phone, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { FieldError } from "@/components/register/fields";
import { readableOnLight, textOn } from "@/lib/register/form-state";

type Swatch = { hex: string; name: string };
type Hsv = { h: number; s: number; v: number };

// Ready-made choices under the picker: strong colours for buttons, soft ones for highlights.
const PRIMARY_SWATCHES: Swatch[] = [
  { hex: "#4056F4", name: "Blue" },
  { hex: "#0F766E", name: "Teal" },
  { hex: "#15803D", name: "Green" },
  { hex: "#B91C1C", name: "Red" },
  { hex: "#C2410C", name: "Orange" },
  { hex: "#7C3AED", name: "Purple" },
  { hex: "#DB2777", name: "Pink" },
  { hex: "#1F2937", name: "Charcoal" },
];

const SECONDARY_SWATCHES: Swatch[] = [
  { hex: "#EEF0FF", name: "Soft blue" },
  { hex: "#CCFBF1", name: "Mint" },
  { hex: "#DCFCE7", name: "Soft green" },
  { hex: "#FDE68A", name: "Yellow" },
  { hex: "#FFEDD5", name: "Peach" },
  { hex: "#FFE4E6", name: "Soft pink" },
  { hex: "#EDE9FE", name: "Lavender" },
  { hex: "#E0F2FE", name: "Sky" },
];

const HEX_RE = /^#[0-9A-F]{6}$/;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

function hexToHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

function hsvToHex({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return `#${[f(5), f(3), f(1)].map((c) => c.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

// A colour square + hue slider + colour code + ready-made colours, opened from a swatch button (one solid colour, no transparency).
function ColourPicker({
  id,
  label,
  value,
  swatches,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string;
  swatches: Swatch[];
  onChange: (hex: string) => void;
  error?: string;
}) {
  const current = value.toUpperCase();
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(current));
  const [seen, setSeen] = useState(current);
  const [draft, setDraft] = useState(current);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const square = useRef<HTMLDivElement>(null);

  // A colour set from outside (ready-made colour, typed code) moves the square and slider; the hue is kept for greys.
  if (current !== seen) {
    setSeen(current);
    setDraft(current);
    if (hsvToHex(hsv) !== current) setHsv(hexToHsv(current));
  }

  function apply(next: Hsv) {
    const hex = hsvToHex(next);
    setHsv(next);
    setSeen(hex);
    setDraft(hex);
    onChange(hex);
  }

  function pickHex(hex: string) {
    const up = hex.toUpperCase();
    setHsv(hexToHsv(up));
    setSeen(up);
    setDraft(up);
    onChange(up);
  }

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  function fromPointer(e: React.PointerEvent) {
    const box = square.current?.getBoundingClientRect();
    if (!box) return;
    apply({ h: hsv.h, s: clamp((e.clientX - box.left) / box.width), v: 1 - clamp((e.clientY - box.top) / box.height) });
  }

  function squareKeys(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    apply({ h: hsv.h, s: clamp(hsv.s + m[0]), v: clamp(hsv.v + m[1]) });
  }

  const name = swatches.find((s) => s.hex === current)?.name ?? "Custom colour";

  return (
    <div ref={root} className="relative flex flex-col gap-2">
      <span id={`${id}-label`} className="text-[15px] font-semibold text-ink">
        {label}
      </span>
      <button
        ref={trigger}
        id={id}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-labelledby={`${id}-label ${id}`}
        className="inline-flex h-12 w-fit items-center gap-3 rounded-control border bg-surface pr-3 pl-2 text-left hover:bg-surface-subtle"
      >
        <span className="size-8 shrink-0 rounded-[8px] border border-black/10" style={{ backgroundColor: current }} aria-hidden="true" />
        <span className="flex flex-col leading-tight">
          <span className="font-mono text-sm font-semibold text-ink">{current}</span>
          <span className="text-xs text-ink-muted">{name}</span>
        </span>
        <ChevronDown className={`size-4 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open ? (
        <div id={`${id}-panel`} role="group" aria-label={`${label} picker`} className="absolute top-full left-0 z-30 mt-2 w-72 rounded-card border bg-surface p-3 shadow-lg">
          <div
            ref={square}
            role="slider"
            tabIndex={0}
            aria-label="Shade"
            aria-valuetext={`${Math.round(hsv.s * 100)}% colour, ${Math.round(hsv.v * 100)}% brightness`}
            aria-valuenow={Math.round(hsv.s * 100)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              fromPointer(e);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) fromPointer(e);
            }}
            onKeyDown={squareKeys}
            className="relative h-40 w-full cursor-crosshair touch-none rounded-control outline-offset-2 focus-visible:outline-2 focus-visible:outline-primary-text"
            style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h} 100% 50%)` }}
          >
            <span
              className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: current }}
            />
          </div>

          <label htmlFor={`${id}-hue`} className="sr-only">
            Colour
          </label>
          <input
            id={`${id}-hue`}
            type="range"
            min={0}
            max={359}
            value={Math.round(hsv.h)}
            onChange={(e) => apply({ ...hsv, h: Number(e.target.value), s: hsv.s || 1, v: hsv.v || 1 })}
            className="mt-3 h-3 w-full cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent [&::-moz-range-thumb]:shadow-[0_0_0_1px_rgba(0,0,0,0.4)] [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
            style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
          />

          <div className="mt-3 flex items-center gap-2">
            <span className="size-10 shrink-0 rounded-control border border-black/10" style={{ backgroundColor: current }} aria-hidden="true" />
            <label htmlFor={`${id}-hex`} className="text-sm font-semibold text-ink-muted">
              #
            </label>
            <input
              id={`${id}-hex`}
              value={draft.replace(/^#/, "")}
              onChange={(e) => {
                const text = `#${e.target.value.trim().replace(/^#/, "").toUpperCase()}`;
                setDraft(text);
                if (HEX_RE.test(text)) pickHex(text);
              }}
              onBlur={() => setDraft(current)}
              maxLength={7}
              spellCheck={false}
              aria-label={`${label} code`}
              className="h-10 w-full min-w-0 rounded-control border bg-surface px-3 font-mono text-sm text-ink uppercase outline-none focus-visible:border-primary-text"
            />
          </div>

          <div className="mt-3 border-t pt-3">
            <p className="mb-2 text-xs font-semibold text-ink-muted">Ready-made colours</p>
            <div className="grid grid-cols-8 gap-1.5">
              {swatches.map((s) => {
                const selected = s.hex === current;
                return (
                  <button
                    key={s.hex}
                    type="button"
                    onClick={() => pickHex(s.hex)}
                    aria-pressed={selected}
                    aria-label={s.name}
                    title={s.name}
                    className={`flex aspect-square items-center justify-center rounded-[8px] border border-black/10 ${selected ? "ring-2 ring-ink ring-offset-1 ring-offset-surface" : ""}`}
                    style={{ backgroundColor: s.hex }}
                  >
                    {selected ? <Check className="size-4" style={{ color: textOn(s.hex) }} aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              trigger.current?.focus();
            }}
            className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-control bg-primary text-[15px] font-semibold text-on-primary hover:bg-primary-hover"
          >
            Done
          </button>
        </div>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

// Primary drives buttons, links and the banner; secondary drives soft accents. The preview is always readable.
export function BrandColours({
  primary,
  secondary,
  onChange,
  businessName,
  errors,
}: {
  primary: string;
  secondary: string;
  onChange: (patch: { primaryColour?: string; secondaryColour?: string }) => void;
  businessName: string;
  errors: { primary?: string; secondary?: string };
}) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="flex flex-col gap-5">
        <ColourPicker
          id="primary-colour"
          label="Primary colour"
          value={primary}
          swatches={PRIMARY_SWATCHES}
          onChange={(primaryColour) => onChange({ primaryColour })}
          error={errors.primary}
        />
        <ColourPicker
          id="secondary-colour"
          label="Secondary colour"
          value={secondary}
          swatches={SECONDARY_SWATCHES}
          onChange={(secondaryColour) => onChange({ secondaryColour })}
          error={errors.secondary}
        />
      </div>

      <div aria-label="Preview of your website colours" className="overflow-hidden rounded-card border bg-surface md:sticky md:top-6 md:self-start">
        <div className="h-12" style={{ backgroundColor: primary }} />
        <div className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-heading text-base font-semibold text-ink">{businessName.trim() || "Your business"}</p>
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: secondary, color: textOn(secondary) }}>
              <Sparkles className="size-3.5" aria-hidden="true" />
              Open now
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <span className="inline-flex h-11 items-center justify-center gap-1.5 rounded-control text-sm font-semibold" style={{ backgroundColor: primary, color: textOn(primary) }}>
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp
            </span>
            <span className="inline-flex h-11 items-center justify-center gap-1.5 rounded-control border text-sm font-semibold text-ink">
              <Phone className="size-4" aria-hidden="true" />
              Call
            </span>
          </div>
          <p className="text-sm font-semibold underline underline-offset-4" style={{ color: readableOnLight(primary) }}>
            View services and prices
          </p>
        </div>
      </div>
    </div>
  );
}
