import { cn } from "@/lib/utils";

// Hand-drawn extras and spot shapes. All decoration: hidden from screen readers, coloured with currentColor.
type Props = { className?: string };

const SPOTS = [
  "M421 88c52 47 76 121 61 190-15 70-69 135-139 166-70 32-157 30-217-9C66 396 33 320 27 246 21 171 43 98 95 56 148 14 232 3 302 14c45 7 84 42 119 74Z",
  "M387 60c61 32 106 93 111 160 5 66-31 137-87 184-56 46-133 68-203 52C138 440 75 386 44 319 13 252 14 172 53 115 92 58 168 24 242 18c50-4 101 19 145 42Z",
  "M338 33c71 21 139 72 157 139 18 68-14 152-68 207-54 56-131 83-203 73-72-9-139-55-174-119C15 269 12 187 47 128 82 68 155 32 226 22c38-5 76 1 112 11Z",
];

export function Spot({ className, shape = 0 }: Props & { shape?: 0 | 1 | 2 }) {
  return (
    <svg viewBox="0 0 512 470" preserveAspectRatio="none" aria-hidden="true" className={className}>
      <path d={SPOTS[shape]} fill="currentColor" />
    </svg>
  );
}

// The curved edge between two sections; its colour is the section it leads into.
export function Wave({ className, flip = false }: Props & { flip?: boolean }) {
  return (
    <svg viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true" className={cn("block h-8 w-full md:h-12 lg:h-16", flip && "-scale-x-100", className)}>
      <path d="M0 64c150 52 320 58 520 20S880-22 1110 14c140 22 240 58 330 46v61H0Z" fill="currentColor" />
    </svg>
  );
}

export function Paw({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <g fill="currentColor">
        <ellipse cx="13" cy="28" rx="6.5" ry="8.5" transform="rotate(-24 13 28)" />
        <ellipse cx="25" cy="15" rx="6.8" ry="9" transform="rotate(-8 25 15)" />
        <ellipse cx="41" cy="15" rx="6.8" ry="9" transform="rotate(10 41 15)" />
        <ellipse cx="53" cy="28" rx="6.5" ry="8.5" transform="rotate(26 53 28)" />
        <path d="M33 30c9 0 18 10 18 19 0 6-4 9-9 9-4 0-6-2-9-2s-5 2-9 2c-5 0-9-3-9-9 0-9 9-19 18-19Z" />
      </g>
    </svg>
  );
}

export function Ball({ className }: Props) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className={className}>
      <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="5" />
      <path d="M9 12c10 4 15 12 15 24M39 12c-6 2-10 5-13 10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Bone({ className }: Props) {
  return (
    <svg viewBox="0 0 80 40" aria-hidden="true" className={className}>
      <path d="M18 13C16 5 24 1 29 6c3 3 2 6 1 8h20c-1-2-2-5 1-8 5-5 13-1 11 7 8-2 12 6 7 11-2 2-4 2-5 2 1 0 3 0 5 2 5 5 1 13-7 11 2 8-6 2-11-3-3-3-2-6-1-8H30c1 2 2 5-1 8-5 5-13 11-11 3-8 2-12-6-7-11 2-2 4-2 5-2-1 0-3 0-5-2-5-5-1-13 7-11Z" fill="currentColor" />
    </svg>
  );
}

// A few steps wandering past the content; only where there's room beside it.
export function PawTrail({ className }: Props) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute hidden w-24 text-petspots-text opacity-15 xl:block", className)}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Paw key={i} className={cn("mb-5 size-9", i % 2 === 0 ? "ml-12" : "ml-0")} />
      ))}
    </div>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

// Points right and a little up; turn it with a class.
export function Arrow({ className }: Props) {
  return (
    <svg viewBox="0 0 120 70" aria-hidden="true" className={className}>
      <path {...stroke} strokeWidth="5" d="M6 58C22 22 58 8 104 24M86 10l20 14-17 18" />
    </svg>
  );
}

export function Sparks({ className }: Props) {
  return (
    <svg viewBox="0 0 70 70" aria-hidden="true" className={className}>
      <path {...stroke} strokeWidth="6" d="M12 48 6 26M30 38 30 12M46 46 60 24" />
    </svg>
  );
}

export function Squiggle({ className }: Props) {
  return (
    <svg viewBox="0 0 240 18" preserveAspectRatio="none" aria-hidden="true" className={className}>
      <path {...stroke} strokeWidth="6" d="M4 11C30 3 52 3 76 10s46 7 72 0 52-8 88-2" />
    </svg>
  );
}
