import { WhatsAppMark } from "@/components/landing/brand-marks";
import { copy, site } from "@/config/business";

export const chatHref = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(copy.quick.chatMessage)}`;
import { cn } from "@/lib/utils";

const q = copy.quick;

// WhatsApp help on larger screens: a pet's collar tag hanging from its ring, swinging gently; pointing at it swings it a little more.
// Phones get WhatsApp inside the bottom bar instead, so nothing floats over the page there.
export function WhatsAppTag({ className }: { className?: string }) {
  return (
    <a
      href={chatHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={q.chatLabel}
      className={cn(
        "group fixed right-6 bottom-6 z-40 hidden flex-col items-center md:flex",
        className,
      )}
    >
      <span aria-hidden="true" className="tag-swing flex origin-top flex-col items-center group-hover:[animation-duration:1.2s]">
        <span className="relative z-10 block size-5 rounded-full border-[3px] border-[#b8bfd3] bg-transparent shadow-[inset_0_1px_1px_rgb(0_0_0/0.25)] md:size-6" />
        <span className="relative -mt-1.5 flex w-24 flex-col items-center rounded-[1.4rem] rounded-t-[2.2rem] border-2 border-[#0d1233] bg-white px-2 pt-4 pb-2.5 text-center text-[#0d1233] shadow-[0_16px_30px_-14px_rgb(10_16_60/0.65)] md:w-[6.5rem] md:pt-5 md:pb-3">
          <span className="absolute top-1.5 size-2.5 rounded-full border-2 border-[#0d1233] bg-canvas md:top-2" />
          <WhatsAppMark className="size-8 md:size-9" />
          <span className="mt-1 font-heading text-[13px] leading-tight font-semibold whitespace-nowrap md:text-[15px]">{q.tagTitle}</span>
          <span className="text-[11px] font-bold whitespace-nowrap text-[#11643a] md:text-xs">{q.tagBody}</span>
        </span>
      </span>
    </a>
  );
}
