import Link from "next/link";

import { Logo } from "@/components/logo";
import { PuzzledDog } from "@/components/puzzled-dog";
import { copy, site } from "@/config/business";
import { cn } from "@/lib/utils";

import styles from "./lost-spot.module.css";

// Must match the desktop media query in lost-spot.module.css.
const WIDE = "(min-width: 1024px) and (min-aspect-ratio: 5/4)";
const button =
  "inline-flex items-center justify-center rounded-full px-5 font-semibold transition-[background-color,scale] duration-200 active:scale-[0.97]";

function Art({ src, wide, className }: { src: string; wide: string; className: string }) {
  return (
    <picture className="contents">
      <source media={WIDE} srcSet={`/404/${wide}`} />
      <img src={`/404/${src}`} alt="" className={cn("absolute", className)} />
    </picture>
  );
}

// The 404 page: a dog on a mountain top loses its connection, the 404 zooms in, then the sky floats while the dog looks around.
export function LostSpot() {
  const t = copy.notFound;
  return (
    <main
      id="main"
      className={cn(styles.page, "relative isolate flex min-h-svh flex-1 flex-col items-center justify-center overflow-hidden text-center text-[#212738]")}
    >
      <Link href="/" aria-label="PetSpots home" className="absolute top-5 left-4 z-1 rounded-sm text-left focus-visible:outline-white md:top-8 md:left-8 lg:top-10 lg:left-14">
        <Logo onBlue large />
      </Link>

      <div aria-hidden="true" className={styles.scene}>
        <Art src="peak.svg" wide="peak-wide.svg" className={cn(styles.peak, styles.back)} />
        <Art src="peak-right.svg" wide="peak-wide.svg" className={cn(styles.peak, styles.right)} />
        <Art src="peak-front.svg" wide="peak-front-wide.svg" className={cn(styles.peak, styles.front)} />
        <p className={cn(styles.number, "font-extrabold whitespace-nowrap text-white select-none")}>
          <span className={styles.digit}>4</span>
          <span className={styles.digit}>0</span>
          <span className={styles.digit}>4</span>
        </p>
        <Art src="cloud.webp" wide="cloud-wide.webp" className={cn(styles.cloud, styles.cloudLeft)} />
        <Art src="cloud.webp" wide="cloud-wide.webp" className={cn(styles.cloud, styles.cloudMiddle)} />
        <Art src="cloud.webp" wide="cloud-wide.webp" className={cn(styles.cloud, styles.cloudRight)} />
        <PuzzledDog />
      </div>

      <div className={cn(styles.words, "relative flex flex-col items-center px-5")}>
        <h1 className={cn(styles.title, "font-heading leading-[1.2] font-semibold")}>{t.title}</h1>
        <p className={cn(styles.line, "leading-[1.364] font-medium text-[#4b5368]")}>{t.body}</p>
        <div className={cn(styles.buttons, "flex flex-col gap-4 md:flex-row")}>
          <Link href="/" className={cn(button, "bg-petspots text-white hover:bg-[#2f43d9]")}>
            {t.home}
          </Link>
          <a href={site.appUrl} target="_blank" rel="noopener noreferrer" className={cn(button, "bg-white hover:bg-[#e8ebff]")}>
            {t.app}
            <span className="sr-only">{copy.family.ctaNewTab}</span>
          </a>
        </div>
      </div>
    </main>
  );
}
