import Link from "next/link";
import { forwardRef } from "react";

import { cn } from "@/lib/utils";

// Spots form and action primitives: 48px targets, 12px radius, labels above fields, visible focus.

const buttonBase =
  "inline-flex h-12 items-center justify-center gap-2 rounded-control px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const buttonVariants = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border bg-surface text-ink hover:bg-surface-subtle",
  tertiary: "text-primary-text hover:bg-selected",
} as const;

type Variant = keyof typeof buttonVariants;

export function Button({
  className,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={cn(buttonBase, buttonVariants[variant], className)} {...props} />;
}

export function ButtonLink({
  className,
  variant = "primary",
  ...props
}: React.ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(buttonBase, buttonVariants[variant], className)} {...props} />;
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-12 w-full rounded-control border bg-surface px-3.5 text-base text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary-text aria-invalid:border-error",
        className,
      )}
      {...props}
    />
  );
});

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-semibold text-ink", className)} {...props} />;
}
