import { cn } from "@/lib/utils";

// Recognisable marks for the places a link is shared, drawn here so they load with the page. Decoration: hidden from screen readers.
type Props = { className?: string };

export function WhatsAppMark({ className }: Props) {
  return (
    <svg viewBox="-6 -6 44 44" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="22" fill="#25d366" />
      <path d="M16 3a12.6 12.6 0 0 0-10.8 19.1L3.6 28.4l6.5-1.7A12.6 12.6 0 1 0 16 3Z" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
      <path
        d="M11.4 9.6c.3-.6.6-.6.9-.6h.7c.2 0 .5 0 .7.5l1 2.3c.1.3.1.5-.1.8l-.7.9c-.2.2-.2.4 0 .7.5.9 1.2 1.7 2 2.3.7.5 1.3.9 2 1.1.3.1.5.1.7-.1l.9-1.1c.2-.3.5-.3.8-.2l2.2 1.1c.3.1.5.3.5.5 0 .4-.1 1.4-.7 2-.6.6-1.6 1.1-2.6 1-1.2-.1-2.9-.7-4.7-2.2-2-1.7-3.2-3.6-3.6-4.9-.4-1.3-.1-2.4.3-3.1Z"
        fill="#fff"
      />
    </svg>
  );
}

export function InstagramMark({ className }: Props) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("rounded-[28%]", className)}>
      <defs>
        <radialGradient id="ig-glow" cx="0.3" cy="1.07" r="1.3">
          <stop offset="0" stopColor="#fdf497" />
          <stop offset="0.1" stopColor="#fdf497" />
          <stop offset="0.5" stopColor="#fd5949" />
          <stop offset="0.7" stopColor="#d6249f" />
          <stop offset="1" stopColor="#285aeb" />
        </radialGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#ig-glow)" />
      <rect x="7" y="7" width="18" height="18" rx="5.5" fill="none" stroke="#fff" strokeWidth="2.4" />
      <circle cx="16" cy="16" r="4.4" fill="none" stroke="#fff" strokeWidth="2.4" />
      <circle cx="21.4" cy="10.6" r="1.4" fill="#fff" />
    </svg>
  );
}
