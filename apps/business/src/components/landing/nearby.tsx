"use client";

import { BadgeCheck, MapPin } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { shopName, useShop } from "@/components/landing/shop";
import { copy } from "@/config/business";
import { cn } from "@/lib/utils";

const n = copy.nearby;

// Two layouts of the same map: tall on phones, wide from 1024px. Positions are percentages of the map.
type Spot = { tall: [number, number]; wide: [number, number] };
const SHOP: Spot = { tall: [50, 50], wide: [52, 56] };

// Pet parents around the shop; each says what they are looking for in turn. Each keeps to one side in both layouts, so its bubble opens inwards.
const PARENTS = [
  { tall: [14, 60], wide: [12, 40], src: "/photos/puppy-tilt.webp", away: "1.2 km", look: 0, pos: "object-[50%_12%]" },
  { tall: [80, 17], wide: [86, 26], src: "/photos/ragdoll.webp", away: "2.4 km", look: 1, pos: "object-[50%_18%]" },
  { tall: [86, 58], wide: [88, 76], src: "/photos/shih-tzu.webp", away: "0.8 km", look: 2, pos: "object-[50%_15%]" },
  { tall: [62, 83], wide: [66, 78], src: "/photos/pug-curious.webp", away: "3.1 km", look: 0, pos: "object-[50%_10%]" },
  { tall: [20, 14], wide: [20, 14], src: "/photos/poodle-wave.webp", away: "1.9 km", look: 1, pos: "object-[50%_14%]" },
] as const;

// Both layouts' positions as CSS variables, read by the classes that place each piece.
const place = (s: { tall: readonly [number, number]; wide: readonly [number, number] }) =>
  ({ "--tx": `${s.tall[0]}%`, "--ty": `${s.tall[1]}%`, "--wx": `${s.wide[0]}%`, "--wy": `${s.wide[1]}%` }) as React.CSSProperties;
const AT = "left-(--tx) top-(--ty) lg:left-(--wx) lg:top-(--wy)";

// The dotted paths from each pet parent to the shop, drawn for one layout.
function Paths({ layout, className }: { layout: "tall" | "wide"; className: string }) {
  const [sx, sy] = SHOP[layout];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={cn("absolute inset-0 size-full", className)} fill="none">
      <g stroke="#4056f4" strokeWidth="2.5" strokeDasharray="3 9" strokeLinecap="round" opacity="0.55">
        {PARENTS.map((p) => (
          <line key={p.src} x1={p[layout][0]} y1={p[layout][1]} x2={sx} y2={sy} vectorEffect="non-scaling-stroke" className="march" />
        ))}
      </g>
    </svg>
  );
}

// Decoration: the visitor's shop at the centre of a pulsing circle, with pet parents nearby asking for it in turn.
export function NearbyMap() {
  const { name, type } = useShop();
  const [asking, setAsking] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setAsking((i) => (i + 1) % PARENTS.length), 2200);
    return () => clearInterval(timer);
  }, []);

  const wants = [type.label, n.wantVet, n.wantFood];

  return (
    <div aria-hidden="true" className="@container relative aspect-[4/5] w-full overflow-hidden rounded-[2rem] bg-[#dfe5fb] shadow-[0_30px_60px_-34px_rgb(10_16_60/0.55)] lg:aspect-[6/5] lg:rounded-[2.5rem]" style={{ "--shop": type.colour } as React.CSSProperties}>
      <svg viewBox="0 0 600 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" fill="none" strokeLinecap="round">
        <path d="M410 -20c-10 70 80 110 74 180s-88 86-64 160 130 84 220 96V-20Z" fill="#c8d4fa" />
        <path d="M-20 360c60 10 120-30 150-80s90-60 130-40" stroke="#c8d4fa" strokeWidth="46" opacity="0.7" />
        <g stroke="#fff">
          <path d="M-20 300C110 274 180 150 320 170S520 300 640 250" strokeWidth="22" />
          <path d="M140 -20C154 140 110 300 176 520M-20 110C120 100 250 62 380 -20M270 520C286 400 390 330 440 200" strokeWidth="11" />
          <path d="M20 410 230 375M40 200l112 30M360 450l140-84M470 60l60 90" strokeWidth="7" />
        </g>
      </svg>
      <Paths layout="tall" className="lg:hidden" />
      <Paths layout="wide" className="hidden lg:block" />

      {[0, 1, 2].map((ring) => (
        <span key={ring} className={cn("radar absolute aspect-square w-[58%] rounded-full border-2 border-petspots/50 bg-petspots/10 lg:w-[46%]", AT)} style={{ ...place(SHOP), animationDelay: `${ring * 1.1}s` }} />
      ))}

      {PARENTS.map((p, i) => {
        const right = p.wide[0] > 50;
        return (
          <span key={p.src} className={cn("absolute -translate-1/2", AT)} style={place(p)}>
            <span className={cn("bob relative block size-[13cqw] max-h-14 max-w-14 min-h-10 min-w-10 overflow-hidden rounded-full border-[3px] border-white bg-white shadow-[0_10px_20px_-8px_rgb(10_16_60/0.6)]", i === asking && "ring-4 ring-zest")} style={{ animationDelay: `${i * 0.4}s` }}>
              <Image src={p.src} alt="" fill sizes="56px" className={cn("object-cover", p.pos)} />
            </span>
            <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-[#212738] shadow-sm sm:text-[11px]">{p.away}</span>
            {i === asking ? (
              <span key={asking} className={cn("chip absolute bottom-full mb-2 rounded-2xl bg-[#0d1233] px-2.5 py-1.5 text-[12px] font-semibold whitespace-nowrap text-white sm:px-3 sm:text-[13px]", right ? "right-0 rounded-br-sm" : "left-0 rounded-bl-sm")}>
                {n.asking.replace("{want}", wants[p.look])}
              </span>
            ) : null}
          </span>
        );
      })}

      <div className={cn("absolute flex -translate-x-1/2 -translate-y-full flex-col items-center", AT)} style={place(SHOP)}>
        <div className="flex max-w-[62cqw] items-center gap-2 rounded-2xl bg-white p-2 pr-3.5 text-[#212738] shadow-[0_18px_40px_-16px_rgb(10_16_60/0.45)] lg:max-w-56 lg:gap-2.5 lg:p-2.5 lg:pr-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--shop) text-white transition-colors duration-700 lg:size-10">
            <type.icon className="size-4.5 lg:size-5" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-heading text-[14px] leading-tight font-semibold lg:text-[15px]">{shopName(name)}</span>
            <span className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-[#3346d3] lg:text-[12px]">
              <BadgeCheck className="size-3.5" />
              {copy.phone.verified}
            </span>
          </span>
        </div>
        <MapPin className="mt-1 size-10 fill-petspots text-white drop-shadow-md lg:size-12" />
      </div>
    </div>
  );
}
