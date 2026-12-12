// The cover a business gets when it hasn't uploaded one: soft waves, circles and dots in its own two colours.
export function DefaultCover({ primary, secondary, className = "" }: { primary: string; secondary: string; className?: string }) {
  const id = `cover-${primary.slice(1)}-${secondary.slice(1)}`;
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 1200 400" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={primary} />
          <stop offset="100%" stopColor={primary} stopOpacity="0.78" />
        </linearGradient>
        <pattern id={`${id}-dots`} width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.6" fill="#ffffff" fillOpacity="0.18" />
        </pattern>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
      </defs>

      <rect width="1200" height="400" fill="#212738" />
      <rect width="1200" height="400" fill={`url(#${id}-bg)`} />
      <rect x="620" width="580" height="400" fill={`url(#${id}-dots)`} />

      <circle cx="1060" cy="70" r="150" fill={secondary} fillOpacity="0.35" />
      <circle cx="930" cy="330" r="90" fill="#ffffff" fillOpacity="0.10" />
      <circle cx="160" cy="-20" r="120" fill="#ffffff" fillOpacity="0.08" />

      <path d="M0 290 C 220 230, 420 360, 640 300 S 1000 210, 1200 270 L 1200 400 L 0 400 Z" fill="#ffffff" fillOpacity="0.10" />
      <path d="M0 330 C 260 290, 460 400, 720 340 S 1060 280, 1200 320 L 1200 400 L 0 400 Z" fill={secondary} fillOpacity="0.30" />
      <path d="M0 370 C 300 340, 520 410, 800 372 S 1100 350, 1200 362 L 1200 400 L 0 400 Z" fill="#ffffff" fillOpacity="0.12" />

      <rect width="1200" height="400" fill={`url(#${id}-fade)`} />
    </svg>
  );
}
