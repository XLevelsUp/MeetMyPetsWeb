"use client";

import { BadgeCheck } from "lucide-react";

import { EmailVerify } from "@/components/register/email-verify";
import { Field, TextInput } from "@/components/register/fields";
import { GoogleButton } from "@/components/register/google-button";
import type { Errors, FormOne } from "@/lib/register/form-state";
import { LIMITS } from "@/lib/register/options";

// Step 1: sign in on the left (Google first, or a verified email), the owner's details on the right; fits one screen.
export function StepAccount({ f, set, errors }: { f: FormOne; set: (patch: Partial<FormOne>) => void; errors: Errors }) {
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <section className="field-theme flex flex-col gap-4 rounded-[1.75rem] bg-surface p-5 shadow-[0_18px_44px_-30px_rgb(33_39_56/0.45)] ring-1 ring-line md:p-7">
        <h3 className="flex items-center gap-2.5 font-heading text-lg font-semibold text-ink md:text-xl">
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zest text-base text-[#212738]">1</span>
          Verify your email
        </h3>
        {f.emailVerified ? (
          <p role="status" className="flex items-center gap-2 rounded-2xl border border-success/40 bg-success/10 px-4 py-3 text-[15px] text-ink">
            <BadgeCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
            <span className="min-w-0 break-all">
              Verified: <span className="font-semibold">{f.businessEmail}</span>
            </span>
          </p>
        ) : (
          <>
            <GoogleButton returnPath="/register" prominent />
            <div className="flex items-center gap-3 text-xs font-semibold tracking-wide text-ink-faint uppercase" aria-hidden="true">
              <span className="h-px flex-1 bg-line" />
              or use your email
              <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}

        <EmailVerify
          email={f.businessEmail}
          displayName={f.displayName.trim() || f.ownerName.trim().split(/\s+/)[0] || ""}
          verified={f.emailVerified}
          // Another email is another account, so it must not keep writing to the first account's draft.
          onEmailChange={(businessEmail) => set({ businessEmail, emailVerified: false, businessId: null, logoPath: null, coverPath: null, heroPath: null })}
          onVerified={() => set({ emailVerified: true })}
          error={errors.businessEmail}
        />
      </section>

      <section className="field-theme flex flex-col gap-4 rounded-[1.75rem] bg-surface p-5 shadow-[0_18px_44px_-30px_rgb(33_39_56/0.45)] ring-1 ring-line md:p-7">
        <h3 className="flex items-center gap-2.5 font-heading text-lg font-semibold text-ink md:text-xl">
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zest text-base text-[#212738]">2</span>
          About you
        </h3>
        <Field label="Owner's full name" required name="ownerName" error={errors.ownerName}>
          {({ id, describedBy, invalid }) => (
            <TextInput
              id={id}
              autoComplete="name"
              placeholder="e.g. Asha Rao"
              maxLength={LIMITS.nameMax}
              value={f.ownerName}
              onChange={(e) =>
                set(f.displayNameEdited ? { ownerName: e.target.value } : { ownerName: e.target.value, displayName: e.target.value.trim().split(/\s+/)[0] ?? "" })
              }
              aria-describedby={describedBy}
              aria-invalid={invalid}
            />
          )}
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {!f.emailVerified ? (
            <Field label="Name in the app">
              {({ id, describedBy }) => (
                <TextInput
                  id={id}
                  autoComplete="given-name"
                  placeholder="e.g. Asha"
                  maxLength={50}
                  value={f.displayName}
                  onChange={(e) => set({ displayName: e.target.value, displayNameEdited: true })}
                  aria-describedby={describedBy}
                />
              )}
            </Field>
          ) : null}

          <Field label="Business phone" required name="phone" error={errors.phone}>
            {({ id, describedBy, invalid }) => (
              <TextInput
                id={id}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                maxLength={16}
                value={f.phone}
                onChange={(e) => set({ phone: e.target.value })}
                aria-describedby={describedBy}
                aria-invalid={invalid}
              />
            )}
          </Field>
        </div>
      </section>
    </div>
  );
}
