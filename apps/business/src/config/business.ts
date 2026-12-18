// Every user-facing string of Spots, in one place. Voice: a capable business tool — clear, specific, calm.

const LIVE_URL = "https://spots.meetmypets.app";
// This site's own address, set per environment so Staging shows and links to itself.
const ownUrl = (process.env.NEXT_PUBLIC_SITE_URL || LIVE_URL).replace(/\/+$/, "");
// Only the live site asks search engines to list it; Staging and local copies stay out of search.
export const listed = ownUrl === LIVE_URL;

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
} as const;

export const copy = {
  nav: {
    features: "What you get",
    howItWorks: "How it works",
    faq: "Questions",
    register: "Register your business",
  },
  home: {
    eyebrow: "For pet businesses",
    title: "Bring your pet business to MeetMyPets",
    lead: "Get your own business website with your services, prices, hours and contact buttons. It goes live as soon as you register, and earns a Verified badge once our team checks your documents.",
    primaryCta: "Register your business",
    secondaryCta: "See how it works",
    reassurance: ["Free to register", "Live as soon as you register", "Verified badge after our review"],
    preview: {
      label: "Your business website",
      yourColours: "Shown in your brand colours",
      name: "Your brand",
      category: "Your category",
      place: "Your area, your city",
      verified: "Verified",
      whatsapp: "WhatsApp",
      call: "Call",
      servicesTitle: "Your services",
      services: [
        { name: "Your service", price: "₹900" },
        { name: "Your service", price: "from ₹500" },
        { name: "Your service", price: "₹200" },
      ],
      hours: "Your opening hours",
    },
  },
  audience: {
    title: "Built for pet professionals",
    lead: "If your work is caring for pets or serving their owners, PetSpots is for you.",
    items: [
      "Veterinary clinics",
      "Grooming",
      "Training",
      "Boarding and daycare",
      "Pet stores",
      "Pet food",
      "Pet pharmacy",
      "Breeders",
      "Adoption and rescue",
      "Accessories and toys",
      "Pet photography",
      "Pet transport",
      "Aquarium and fish",
      "Cremation and memorial",
    ],
  },
  features: {
    title: "What you get",
    lead: "One business page that does the work of a website, a price list and a contact card.",
    items: [
      { title: "A business page", body: "Your logo, cover photo, description and brand colours, on a page with its own web address." },
      { title: "Services and products", body: "List what you offer with prices, so pet owners know what to expect before they call." },
      { title: "Hours and location", body: "Opening hours for every day, holidays, and your address on the map. You can hide the exact address." },
      { title: "One-tap contact", body: "Call and WhatsApp buttons take customers straight to you. No booking system to learn." },
      { title: "Verified badge", body: "Our team checks your documents. The badge appears only after a real review." },
      { title: "Found in the app", body: "Pet owners can find you when they search nearby in the MeetMyPets app." },
    ],
  },
  steps: {
    title: "How it works",
    lead: "Most businesses finish registration in one sitting.",
    items: [
      { title: "Register", body: "Fill in your business details and verify your business email." },
      { title: "Add your documents", body: "Upload proof such as a storefront photo, PAN or ID, or a licence, depending on your business." },
      { title: "Your website is live", body: "Your website opens straight away at its own address. Share it on Instagram, WhatsApp or a QR code." },
      { title: "Get the Verified badge", body: "Our team checks your documents. Once they're accepted, your website shows the Verified badge." },
    ],
    later: "Optional details like products, tagline and holiday hours can be added after you submit, or skipped for now.",
  },
  checklist: {
    title: "Keep these ready",
    lead: "Having these at hand makes registration quick.",
    items: [
      "Business name, category and a short description (150–750 characters)",
      "Business phone number and an email you can open now",
      "Address with a map pin, unless you work only online",
      "Opening hours for each day of the week",
      "Owner's full name, and your GST number or PAN/ID",
      "A storefront photo if you have a shop",
      "A licence if you are a vet, breeder or rescue",
    ],
  },
  faq: {
    title: "Questions",
    items: [
      {
        q: "Does it cost anything?",
        a: "Registering your business and getting verified is free.",
      },
      {
        q: "When will my website be visible?",
        a: "Straight away. Your website goes live as soon as you register, and shows the Verified badge once our team has checked your documents.",
      },
      {
        q: "Is my personal information safe?",
        a: "The owner's name and your documents are encrypted before upload. Only our review team can open them, and every time they do, it is recorded with a reason.",
      },
      {
        q: "I already use the MeetMyPets app. Do I need a new account?",
        a: "No. Use the same email as in the app and your business is added to that account.",
      },
    ],
  },
  closing: {
    title: "Ready to list your business?",
    lead: "Your website goes live as soon as you register.",
  },
  footer: {
    rights: "© {year} MeetMyPets. PetSpots is part of MeetMyPets.",
    privacy: "Privacy",
    terms: "Terms",
    app: "MeetMyPets app",
  },
} as const;
