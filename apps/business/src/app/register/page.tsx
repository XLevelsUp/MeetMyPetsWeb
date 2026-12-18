import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import type { Metadata } from "next";

import { listed } from "@/config/business";
import Link from "next/link";

import { Ball, Bone, Paw, Wave } from "@/components/landing/doodles";
import { Playful } from "@/components/landing/playful";
import { Logo } from "@/components/logo";
import { RegisterFlow } from "@/components/register/register-flow";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Register your business", alternates: { canonical: "/register" }, robots: { index: listed, follow: listed } };

// Where the faint paws sit on the blue band.
const PAWS = ["top-[12%] left-[3%] size-14 -rotate-12", "top-[56%] left-[14%] size-9 rotate-12", "top-[20%] left-[38%] size-8 -rotate-6", "top-[62%] right-[30%] size-12 rotate-[20deg]", "top-[10%] right-[18%] size-10 -rotate-12", "top-[48%] right-[3%] size-16 rotate-6"];

export default function RegisterPage() {
  return (
    <>
      <Playful />
      <header className="relative z-10 bg-petspots text-white [&_:focus-visible]:outline-white">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
          <Link href="/" aria-label="PetSpots home" className="rounded-sm">
            <Logo onBlue />
          </Link>
          <Link href="/" className="inline-flex h-11 items-center gap-1.5 rounded-control px-3 text-[15px] font-semibold text-white hover:bg-white/10">
            <ArrowLeft className="size-5" aria-hidden="true" />
            <span className="hidden sm:inline">Back to PetSpots</span>
            <span className="sm:hidden">Back</span>
          </Link>
        </div>
      </header>
      <main id="main" data-paws="var(--color-zest)" className="relative isolate flex-1 overflow-x-clip px-4 py-6 md:px-6 md:py-8">
        {/* Decoration only: a blue band with a wave edge, faint paws, drifting toys and two pets sitting on the wave. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10">
          <div className="relative h-[12rem] bg-petspots md:h-[12.5rem]">
            {PAWS.map((paw, i) => (
              <Paw key={i} className={cn("absolute text-white/10", paw)} />
            ))}
            <span data-depth="28" className="absolute top-[18%] left-[6%] hidden lg:block">
              <Ball className="drift size-11 text-white/35" />
            </span>
            <span data-depth="-36" className="absolute top-[30%] right-[7%] hidden lg:block">
              <Bone className="drift w-16 rotate-[24deg] text-white/35 [animation-delay:-3s]" />
            </span>
          </div>
          <div className="-mt-px bg-petspots">
            <Wave className="text-canvas" />
          </div>
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[9rem] -z-10 mx-auto hidden w-full max-w-[96rem] min-[1400px]:block md:top-[9.5rem]">
          <Image data-pet src="/photos/rabbit-peek.webp" alt="" width={958} height={1065} sizes="140px" className="pointer-events-auto absolute left-6 w-32" />
          <Image data-pet src="/photos/poodle-wave.webp" alt="" width={882} height={1181} sizes="120px" className="pointer-events-auto absolute right-8 -mt-10 w-28" />
        </div>
        <RegisterFlow />
      </main>
    </>
  );
}
