"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Wave } from "@/components/landing/doodles";
import { SHOP_TYPES, useShop } from "@/components/landing/shop";
import { copy } from "@/config/business";

const a = copy.audience;

// One little shop per trade, in the order of the wording: its awning colour and what is seen through its window. A photo fills the window; a cut-out pet stands behind the counter.
const SHOPS = [
  { colour: "#4056f4", src: "/photos/grooming.webp", photo: true, width: 0, height: 0 },
  { colour: "var(--color-zest)", src: "/photos/vet.webp", photo: true, width: 0, height: 0 },
  { colour: "#212738", src: "/photos/boxer-store.webp", photo: true, width: 0, height: 0 },
  { colour: "#8fa0ff", src: "/photos/daycare.webp", photo: true, width: 0, height: 0 },
  { colour: "#4056f4", src: "/photos/poodle-wave.webp", photo: false, width: 882, height: 1181 },
  { colour: "var(--color-zest)", src: "/photos/store.webp", photo: true, width: 0, height: 0 },
] as const;

// A street of pet shops, one for each kind of business. Each opens registration with its trade already chosen.
export function Trades() {
  const { pick } = useShop();
  return (
    <section aria-labelledby="audience-title">
      <div className="bg-zest">
        <Wave className="text-canvas" />
      </div>
      <div className="mx-auto w-full max-w-6xl px-5 pt-6 pb-12 text-center md:px-8 md:pb-14">
        <h2 id="audience-title" className="mx-auto max-w-3xl font-heading text-display font-semibold text-balance text-ink">
          {a.title}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-ink-muted">{a.lead}</p>

        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:gap-x-10 lg:gap-y-12">
          {a.trades.map((t, i) => {
            const shop = SHOPS[i];
            return (
              <li key={t.label}>
                <Link
                  href={t.type ? `/register?type=${t.type}` : "/register"}
                  onClick={() => {
                    const known = SHOP_TYPES.find((s) => s.code === t.type);
                    if (known) pick(known);
                  }}
                  className="group block rounded-2xl text-left"
                  style={{ "--c": shop.colour } as React.CSSProperties}
                >
                  <span aria-hidden="true" className="relative block">
                    {/* Room for two lines, so a long name doesn't push its shop lower than the ones beside it. */}
                    <span className="relative z-20 -mb-1 flex min-h-[54px] items-end justify-center md:min-h-[59px] lg:min-h-0">
                      <span className="block w-[84%] rounded-lg border-[3px] border-[#212738] bg-white px-2 py-1 text-center font-heading text-base leading-tight font-semibold text-[#212738] shadow-[0_6px_0_-2px_rgb(33_39_56/0.2)] md:text-lg lg:text-xl">{t.label}</span>
                    </span>
                    <span className="awning relative z-10 block h-8 origin-top rounded-t-xl md:h-10" />
                    <span className="relative mx-[5%] block h-36 overflow-hidden border-x-[6px] border-(--c) bg-[#eef1ff] sm:h-44 md:h-48 lg:h-56">
                      {shop.photo ? (
                        <Image src={shop.src} alt="" fill sizes="(min-width: 1024px) 320px, (min-width: 768px) 30vw, 46vw" className="object-cover transition-[scale] duration-700 ease-out group-hover:scale-105" />
                      ) : (
                        <Image
                          data-pet
                          src={shop.src}
                          alt=""
                          width={shop.width}
                          height={shop.height}
                          sizes="(min-width: 1024px) 300px, (min-width: 768px) 30vw, 46vw"
                          className="absolute bottom-[-6%] left-1/2 h-[92%] w-auto max-w-none -translate-x-1/2 translate-y-[6%] transition-transform duration-500 ease-[cubic-bezier(0.2,1.4,0.4,1)] group-hover:translate-y-[-4%]"
                        />
                      )}
                    </span>
                    <span className="relative z-10 block h-4 rounded-md bg-(--c) md:h-5" />
                    <span className="counter mx-[3%] block h-8 rounded-b-lg md:h-10" />
                  </span>
                  <span className="mt-3 block font-heading text-lg font-semibold text-ink md:text-xl">{t.label}</span>
                  <span className="mt-1 hidden text-base text-ink-muted sm:block">{t.body}</span>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-[15px] font-bold text-petspots-text">
                    {a.cta}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="bg-canvas">
        <Wave flip className="text-selected" />
      </div>
    </section>
  );
}
