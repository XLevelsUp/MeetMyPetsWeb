import Image from "next/image";

import { cn } from "@/lib/utils";

// Fits the name to the sign on one line, in cqw so it follows the picture's size; capitals count wider.
function signSize(text: string): string {
  const length = Math.max([...text].reduce((sum, c) => sum + (/[A-Z]/.test(c) ? 1.3 : 1), 0), 1);
  return `${Math.min(10.5, 165 / length).toFixed(2)}cqw`;
}

// The landing page's little shop, built up as the form is filled: a blue blueprint silhouette, coloured in from the bottom by `progress` (0 to 1).
// Its sign shows the business name once one is typed, light on the outline and dark once the sign itself is coloured in. Decoration: the step list beside it says the same in words.
export function ShopProgress({ progress, name, className }: { progress: number; name: string; className?: string }) {
  const shown = name.trim();
  const built = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <div aria-hidden="true" className={cn("relative", className)}>
      <span className="block aspect-[1063/1184] w-full bg-[#5b6fff]/55 [mask:url(/photos/hero-shop.webp)_center/contain_no-repeat]" />
      <Image
        src="/photos/hero-shop.webp"
        alt=""
        width={1063}
        height={1184}
        sizes="220px"
        className="absolute inset-0 h-auto w-full transition-[clip-path] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{ clipPath: `inset(${100 - built}% 0 0 0)` }}
      />
      <div className="@container absolute top-[10.9%] left-[18.63%] flex h-[9.97%] w-[72.06%] items-center justify-center overflow-hidden px-[2%]">
        <span key={shown} style={{ fontSize: signSize(shown || "Your shop") }} className={cn("shop-swap truncate font-heading leading-none font-semibold", built >= 89 ? (shown ? "text-[#0d1233]" : "text-[#646b7e]") : shown ? "text-white" : "text-white/70")}>
          {shown || "Your shop"}
        </span>
      </div>
    </div>
  );
}
