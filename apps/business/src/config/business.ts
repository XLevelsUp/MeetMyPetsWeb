// Every string of the PetSpots landing page, in one place. Voice: a capable business tool — clear, specific, calm.

const LIVE_URL = "https://spots.meetmypets.app";
// This site's own address, set per environment so Staging shows and links to itself.
const ownUrl = (process.env.NEXT_PUBLIC_SITE_URL || LIVE_URL).replace(/\/+$/, "");
// Only the live site asks search engines to list it; Staging and local copies stay out of search.
export const listed = ownUrl === LIVE_URL;
// Set only once the MeetMyPets app opens these links; empty keeps every button on this site's own chat page.
const appChatBase = (process.env.NEXT_PUBLIC_APP_CHAT_URL ?? "").replace(/\/+$/, "");

export const site = {
  name: "PetSpots",
  family: "by MeetMyPets",
  url: ownUrl,
  description:
    "PetSpots is the MeetMyPets business platform for vets, groomers, trainers, boarders and pet stores. Register your business, get verified, and reach pet owners in the MeetMyPets app.",
  privacyUrl: "https://meetmypets.app/privacy",
  termsUrl: "https://meetmypets.app/terms",
  appUrl: "https://meetmypets.app",
  reportEmail: "hello@meetmypets.app",
  // MeetMyPets' WhatsApp, as on meetmypets.app: digits only, for wa.me links.
  whatsapp: "919047055888",
  playStoreUrl: "https://play.google.com/store/apps/details?id=com.xlu.meetmypets",
  // Empty until the iPhone app is in the App Store; until then iPhone visitors are offered WhatsApp and Call instead.
  appStoreUrl: "",
  appChat: { ready: Boolean(appChatBase), base: appChatBase },
} as const;

// What the visitor tapped, in the backend's start_business_chat p_context words; the name is at most 80 characters there.
export const CHAT_TYPES = ["product", "service", "visit", "brand"] as const;
export type ChatAbout = { type: (typeof CHAT_TYPES)[number]; name?: string };

// The app's limits for a chat link.
export const CHAT_MESSAGE_MAX = 400;
const CHAT_NAME_MAX = 80;
// Cuts to the limit without leaving half an emoji at the end.
export const cutText = (text: string, max: number) => text.slice(0, max).replace(/[\uD800-\uDBFF]$/, "");

function chatQuery(message: string, about?: ChatAbout): string {
  const q = new URLSearchParams({ m: cutText(message, CHAT_MESSAGE_MAX) });
  if (about) q.set("type", about.type);
  if (about?.name?.trim()) q.set("name", cutText(about.name.trim(), CHAT_NAME_MAX));
  // %20, not "+": some app link parsers keep a plus sign as typed.
  return q.toString().replace(/\+/g, "%20");
}

// The MeetMyPets app link that opens a chat with this business, with the message typed in.
export const appChatLink = (slug: string, message: string, about?: ChatAbout) => `${site.appChat.base}/${encodeURIComponent(slug)}?${chatQuery(message, about)}`;

// Android: asks for the app by name, so it opens even when the phone hasn't verified our links; without the app it goes to Google Play.
export const androidChatLink = (slug: string, message: string, about?: ChatAbout) =>
  `${appChatLink(slug, message, about).replace(/^https?:/, "intent:")}#Intent;scheme=https;package=com.xlu.meetmypets;S.browser_fallback_url=${encodeURIComponent(site.playStoreUrl)};end`;

// Where every enquiry button goes: straight into the app once it is ready, until then this site's chat page.
export const chatHref = (slug: string, message: string, about?: ChatAbout) =>
  site.appChat.ready ? appChatLink(slug, message, about) : `/${encodeURIComponent(slug)}/chat?${chatQuery(message, about)}`;

export const copy = {
  nav: {
    features: "What you get",
    howItWorks: "How it works",
    faq: "Questions",
    register: "Create my page",
  },
  home: {
    title: "Every pet business deserves its own spot online.",
    lead: "A free website for your business. A simpler way for pet parents to discover you.",
    nameLabel: "What's your shop called?",
    namePlaceholder: "e.g. Happy Paws",
    address: "Your address:",
    primaryCta: "Create my page",
    trades: ["Grooming", "Vet clinics", "Pet stores", "Boarding", "Training", "Pet food", "Pharmacy", "Adoption", "Photography", "Pet transport", "Aquariums"],
    sign: "Type your shop name",
    imageAlt: "A small blue and white pet shop run by a smiling golden retriever puppy, with a kitten, a rabbit and a budgie visiting",
    tapSign: "Tap the sign to type",
    openTag: "OPEN",
    opened: "{name} is open! 🎉",
  },
  // An offer with a limit, not a claim that 1,000 businesses already joined. The number is live, or not shown at all.
  vip: {
    title: "Be Among Our First 1,000 VIP Businesses",
    body: "Be part of the first 1,000 businesses shaping the pet care community.",
    left: "{n} places left",
    lastOne: "1 place left",
    unit: "places left",
    unitOne: "place left",
    full: "All 1,000 VIP places are taken",
    cta: "Claim my Spot",
    joined: "{n} businesses have already joined",
    hero: "Register now to claim yours.",
    imageAlt: "A husky, a tabby cat, a lop-eared rabbit and a cockatiel side by side",
  },
  problem: {
    title: "Give your business a voice online.",
    lead: "Make it easier for customers to know what you offer and when to visit.",
    without: "Without PetSpots",
    with: "With PetSpots",
    messages: ["How much does grooming cost?", "What are your opening hours?", "Where is your shop exactly?", "What services do you offer?"],
    more: "Different customers. Same questions.",
    reply: "Hi! All our business details are just a tap away",
    answers: ["Prices", "Timings", "Location"],
    thanks: "Perfect! See you on Sunday.",
    pugAlt: "A puzzled pug puppy, tired of the same questions",
    dogAlt: "A happy shih tzu puppy",
  },
  tour: {
    title: "Everything your business needs. One Spot.",
    lead: "Choose what your own website could look like.",
    typeLabel: "See it as:",
    items: [
      { part: "look", title: "Your own look", body: "Photos, logo and colours." },
      { part: "badge", title: "Verified badge", body: "Checked by our team." },
      { part: "contact", title: "WhatsApp and call", body: "Reach you in one tap." },
      { part: "prices", title: "Services and prices", body: "No more \"how much?\"" },
      { part: "hours", title: "Opening hours", body: "Every day, holidays too." },
      { part: "map", title: "Your location", body: "A pin to your door." },
    ],
  },
  phone: {
    caption: "Example of a PetSpots page, with sample services and prices",
    place: "Your area",
    verified: "Verified",
    whatsapp: "WhatsApp",
    call: "Call",
    prices: "Services and prices",
    hours: "Opening hours",
    hoursRows: [
      { day: "Mon to Sat", time: "9 AM to 8 PM" },
      { day: "Sunday", time: "Closed" },
    ],
    find: "Find us",
  },
  nearby: {
    title: "Your next customer could be closer than you think.",
    body: "Be discoverable on MeetMyPets",
    bodyMark: "whenever someone nearby searches for you.",
    points: [
      { title: "They search near them", body: "For a groomer, a vet or a pet store close by." },
      { title: "They Find Your Business", body: "They see your business, distance and verification status." },
      { title: "They reach you in one tap", body: "Call, WhatsApp or get directions to your door." },
    ],
    asking: "Looking for {want}!",
    wantVet: "a vet",
    wantFood: "pet food",
    imageAlt: "A golden retriever puppy and an orange kitten sitting together in blue bandanas",
  },
  share: {
    title: "One link. Put it everywhere.",
    body: "Customers open it and see your prices, timings and location. No more typing the same reply.",
    placesLabel: "Places to share your link",
    places: ["Share on WhatsApp", "Add it to Instagram", "Display at Your Store"],
    customer: "Priya",
    ask: "Hi! What are your prices?",
    reply: "Everything is here:",
    thanks: "Perfect! See you Saturday 🐾",
    bio: "Prices, timings and how to find us 👇",
    poster: "Find us on PetSpots",
  },
  audience: {
    title: "Whatever you do for pets, there's a spot for you.",
    lead: "Pick your kind of business to start your page.",
    cta: "Claim My Spot",
    trades: [
      { label: "Grooming & Spa", body: "Showcase your grooming services, packages and prices.", type: "grooming", chips: ["Bath and dry", "Haircut", "Nail trim"] },
      { label: "Veterinary Clinics", body: "Display your services, consultation hours and emergency availability.", type: "veterinary", chips: ["Check-ups", "Vaccination", "Emergencies"] },
      { label: "Pet Stores", body: "Showcase your products, prices and availability.", type: "pet_store", chips: ["Food and treats", "Toys", "Beds and litter"] },
      { label: "Pet Boarding", body: "Showcase your boarding facilities, rates and availability.", type: "boarding_daycare", chips: ["Overnight stay", "Day care", "Pick-up and drop"] },
      { label: "Pet Training", body: "Showcase your training programmes, prices and service areas.", type: "training", chips: ["Puppy training", "Obedience", "Behaviour"] },
      { label: "More Pet Businesses", body: "Food, pharmacy, adoption, photography, transport and more — all belong here.", type: null, chips: ["Photography", "Pet transport", "Aquariums"] },
    ],
  },
  quick: {
    cta: "Create my page",
    chatLabel: "Chat with us on WhatsApp (opens in a new tab)",
    tagTitle: "Need help?",
    chatBar: "Chat",
    tagBody: "WhatsApp us",
    chatMessage: "Hi! I have a question about PetSpots for my pet business.",
  },
  compare: {
    title: "Why PetSpots?",
    lead: "Three ways to be online, side by side.",
    feature: "Feature",
    columns: ["PetSpots", "Own website", "Only Instagram"],
    notes: ["Made for pet businesses", "Needs a designer", "Posts and DMs only"],
    best: "Best choice",
    cta: "Create my page",
    yes: "Yes",
    no: "No",
    rows: [
      { label: "Cost to start", values: ["Free", "Costs money", "Free"] },
      { label: "Ready in", values: ["10 min", "Weeks", "Minutes"] },
      { label: "In an app made for pet parents", values: [true, false, false] },
      { label: "Prices and timings in one place", values: [true, true, false] },
      { label: "Map and directions", values: [true, true, false] },
      { label: "Verified badge", values: [true, false, false] },
      { label: "Found in the MeetMyPets app", values: [true, false, false] },
    ],
    note: "Use them together: put your PetSpots link in your Instagram bio.",
  },
  notFound: {
    title: "Uh-oh! This Spot Seems to Have Gone Missing!",
    body: "Looks like there’s no business at this spot!",
    home: "Explore PetSpots",
    app: "Explore MeetMyPets",
  },
  family: {
    title: "Two platforms. One connected pet community.",
    body: "One connected platform where pet parents discover, pet businesses grow and the pet community comes together.",
    parents: "For those who love pets",
    parentsKind: "Find your community",
    you: "For those who care for pets",
    youKind: "Showcase, connect and grow",
    catAlt: "A fluffy ragdoll cat sitting by the MeetMyPets card",
    puppyAlt: "A golden retriever puppy tilting its head by the PetSpots card",
    rabbitAlt: "A rabbit peeking over the two cards",
    howTitle: "How MeetMyPets helps pet parents find you",
    cta: "See the MeetMyPets app",
    ctaNewTab: "(opens meetmypets.app in a new tab)",
    steps: [
      { title: "They Open MeetMyPets", body: "Their search for pet care starts here." },
      { title: "A Search Brings Them Closer", body: "They search for pet essentials and services nearby." },
      { title: "Your Spot Catches Their Attention", body: "Discover your registered business profile." },
      { title: "They Connect Beyond the App", body: "They reach out via call or WhatsApp." },
    ],
  },
  steps: {
    title: "Online in 3 simple steps",
    items: [
      { title: "Sign up", tag: "Free", imageAlt: "A toy poodle waving hello", body: "Get your pet business online in minutes." },
      { title: "Go live", tag: "Live", imageAlt: "A beagle puppy jumping with joy", body: "Your website is ready to share." },
      { title: "Get verified", tag: "Verified", imageAlt: "A proud husky in a blue bandana", body: "Get recognised with MeetMyPets badge." },
    ],
    readyLabel: "Have ready:",
    ready: ["Address", "Opening hours", "Phone number"],
    optional: "Documents (optional)",
  },
  trust: {
    title: "The Verified badge earns their trust.",
    lead: "Every MeetMyPets Verified badge reflects",
    leadMark: "a business reviewed by our team.",
    badge: "Verified",
    listing: "Your brand",
    listingNote: "Checked by PetSpots",
    imageAlt: "A beagle puppy and a ragdoll kitten cuddled together",
    items: [
      { title: "Checked by a real person", body: "Every Verified Spot is reviewed by MeetMyPets." },
      { title: "Seen the moment they visit", body: "Your Verified badge is visible on your website." },
      { title: "Your documents stay private", body: "Accessible only to our team." },
    ],
  },
  faq: {
    title: "Everything you need to know.",
    lead: "Tap a question and let our little experts answer.",
    helpTitle: "Still have a question?",
    helpCta: "Email us",
    imageAlt: "A hamster and a cockatiel peeking over the edge",
    items: [
      { q: "Is it really free?", a: "Yes. Registering your business, getting your page and being verified are all free." },
      { q: "Do I need a website already?", a: "No. Your PetSpots page is your website, with its own address to share." },
      { q: "Do I need to upload documents?", a: "No, they're optional. A shop photo, ID or licence helps our team review your business." },
      { q: "How do I get the Verified badge?", a: "Submit your page and our team checks it. Once it's approved, the badge appears on your page. Documents are optional, but help us check you." },
      { q: "How will pet owners find me?", a: "In the MeetMyPets app, when they look for pet services near them, and through the link you share yourself." },
      { q: "I already use the MeetMyPets app. Do I need a new account?", a: "No. Use the same email as in the app and your business is added to that account." },
    ],
  },
  closing: {
    title: "Your passion for pets deserves to be discovered.",
    lead: "Create your free page today.",
    cta: "Create my Spot",
    imageAlt: "A guinea pig, rabbit, kitten, Dalmatian puppy, Cavapoo puppy, grey cat and budgie sitting in a row",
  },
  footer: {
    rights: "© {year} MeetMyPets. PetSpots is part of MeetMyPets.",
    privacy: "Privacy",
    terms: "Terms",
    app: "MeetMyPets app",
  },
} as const;
