"use client";

import { ArrowLeft, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { fullNumber, readPreview, type Saved } from "@/components/business-site";
import { Logo } from "@/components/logo";
import { androidChatLink, appChatLink, site, type ChatAbout } from "@/config/business";
import { SAVING_CONNECTED } from "@/lib/register/connection";
import { loadPublicBusiness } from "@/lib/register/load-public";

const subscribeNothing = () => () => {};

// Google Play's four-colour logo, as on meetmypets.app's install button.
function GooglePlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-[18px]" aria-hidden="true">
      <path d="M3.609 1.814L13.792 12 3.61 22.186a2.023 2.023 0 0 1-.61-1.464V3.278c0-.573.226-1.09.609-1.464z" fill="#00E676" />
      <path d="M17.067 8.723L5.253 1.587l9.592 9.36 2.222-2.224z" fill="#FFD600" />
      <path d="M3.61 22.186l13.457-7.755-2.222-2.224L3.61 22.186z" fill="#00B0FF" />
      <path d="M19.488 10.119l-2.421-1.396-2.222 2.224 2.222 2.224 2.421-1.396c.725-.418.725-1.238 0-1.656z" fill="#FF3D00" />
    </svg>
  );
}

// iPhone and iPad, including iPads that report themselves as a Mac.
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const isAndroid = () => /Android/i.test(navigator.userAgent);

export function BusinessChat({ slug, message, about }: { slug: string; message: string; about?: ChatAbout }) {
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  if (!mounted) return <div className="min-h-svh" aria-busy="true" />;
  return <ChatLoader slug={slug} message={message} about={about} />;
}

function ChatLoader({ slug, message, about }: { slug: string; message: string; about?: ChatAbout }) {
  const [loaded, setLoaded] = useState<Saved | null | "loading">(() => (SAVING_CONNECTED ? "loading" : readPreview(slug)));

  useEffect(() => {
    if (!SAVING_CONNECTED) return;
    let active = true;
    loadPublicBusiness(slug)
      .then((page) => active && setLoaded(page))
      .catch(() => active && setLoaded(null));
    return () => {
      active = false;
    };
  }, [slug]);

  if (loaded === "loading") return <div className="min-h-svh" aria-busy="true" />;
  if (!loaded) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
        <p className="font-heading text-2xl font-bold text-ink">This business page isn&apos;t available</p>
        <Link href="/" className="inline-flex h-11 items-center rounded-full border px-5 font-semibold text-ink">
          Go to {site.name}
        </Link>
      </main>
    );
  }
  return <ChatView saved={loaded} slug={slug} message={message} about={about} />;
}

// Our own brand page, not the business's colours: one clear job, getting the MeetMyPets app. The message rides along in the link.
function ChatView({ saved, slug, message, about }: { saved: Saved; slug: string; message: string; about?: ChatAbout }) {
  const { f } = saved;
  const name = f.businessName.trim() || "this business";
  const text = message.trim() || `Hi ${name}, I found you on ${site.name}.`;
  const logo = saved.media?.logo ?? null;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
  const ready = site.appChat.ready;
  // No iPhone app yet: iPhone visitors can't install it, so they reach the business on WhatsApp or by phone instead.
  const appleWithoutApp = isApple() && !site.appStoreUrl;
  const whatsapp = f.whatsappSameAsPhone ? f.phone : f.whatsapp || f.phone;
  const whatsappHref = fullNumber(whatsapp) ? `https://wa.me/${fullNumber(whatsapp)}?text=${encodeURIComponent(text)}` : null;
  const callHref = fullNumber(f.phone) ? `tel:+${fullNumber(f.phone)}` : null;
  const storeUrl = isApple() ? site.appStoreUrl : site.playStoreUrl;
  // Google Play green with the Play logo in a white tile, the same install button as meetmypets.app.
  const primary =
    "inline-flex h-14 w-full items-center justify-center gap-3 rounded-full bg-[#01875F] px-6 text-lg font-bold text-white shadow-[0_16px_32px_-14px_rgb(1_135_95/0.85)] transition hover:bg-[#00704E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#01875F] md:h-16";
  const secondary =
    "inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-full border-2 border-petspots/30 bg-white px-6 text-base font-bold text-[#212738] transition hover:border-petspots hover:bg-petspots/5";

  return (
    <div className="flex min-h-svh flex-col bg-canvas text-ink">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-4 md:px-6">
        <Link href={`/${encodeURIComponent(slug)}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink-muted transition hover:text-ink md:text-base">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to {name}
        </Link>
        <Link href="/" aria-label={`${site.name} home`} className="shrink-0">
          <Logo />
        </Link>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 pt-2 pb-16 md:items-center md:pt-0">
        <div className="w-full max-w-md overflow-hidden rounded-[28px] bg-white shadow-[0_30px_60px_-30px_rgb(33_39_56/0.45)] ring-1 ring-black/5">
          <div className="relative isolate overflow-hidden bg-petspots px-6 pt-7 pb-8 text-white md:px-8 md:pt-8 md:pb-9">
            <span aria-hidden="true" className="absolute -top-14 -right-14 -z-10 size-40 rounded-full bg-zest" />
            <span aria-hidden="true" className="absolute top-14 -right-6 -z-10 size-16 rounded-full bg-white/15" />
            <span aria-hidden="true" className="absolute -bottom-20 -left-10 -z-10 size-40 rounded-full bg-white/5" />
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white font-heading text-base font-extrabold text-petspots ring-[3px] ring-zest">
                {/* eslint-disable-next-line @next/next/no-img-element -- owners' logos live in storage */}
                {logo ? <img src={logo} alt="" className="size-full object-cover" /> : initials}
              </span>
              <p className="min-w-0 truncate text-sm font-semibold text-white/85">
                Chat with <span className="text-white">{name}</span>
              </p>
            </div>
            <h1 className="mt-6 font-heading text-[1.75rem] leading-tight font-extrabold text-balance md:text-3xl">
              {appleWithoutApp ? (
                "MeetMyPets for iPhone is coming soon"
              ) : (
                <>
                  Continue on the{" "}
                  <span className="underline decoration-zest decoration-[5px] underline-offset-[7px]">MeetMyPets app</span>
                </>
              )}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-white/85">
              {appleWithoutApp ? `Until then, you can reach ${name} directly.` : ready ? `Get the free app to message ${name}. Once it's installed, come back here and tap “Open it”.` : `Get the free app to message ${name}.`}
            </p>
          </div>

          <div className="flex flex-col gap-3 px-6 py-6 md:px-8 md:py-7">
            {appleWithoutApp ? (
              <>
                {whatsappHref ? (
                  <a href={whatsappHref} target="_blank" rel="noreferrer" className={primary}>
                    <MessageCircle className="size-5" aria-hidden="true" />
                    Message on WhatsApp
                  </a>
                ) : null}
                {callHref ? (
                  <a href={callHref} className={secondary}>
                    <Phone className="size-5" aria-hidden="true" />
                    Call {name}
                  </a>
                ) : null}
              </>
            ) : (
              <>
                <a href={storeUrl} target="_blank" rel="noreferrer" className={primary}>
                  <span className="grid size-8 place-items-center rounded-lg bg-white shadow-xs">
                    <GooglePlayIcon />
                  </span>
                  Download MeetMyPets
                </a>
                <p className="flex items-center justify-center gap-2 text-sm text-ink-muted">
                  <span className="rounded-full bg-zest px-2.5 py-0.5 text-xs font-bold tracking-wide text-[#212738] uppercase">Free</span>
                  on Google Play
                </p>
                {ready ? (
                  <a href={(isAndroid() ? androidChatLink : appChatLink)(slug, text, about)} className={secondary}>
                    Already have the app? Open it
                  </a>
                ) : null}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
