// Code-level site settings for the events site: header navigation, the one
// call-to-action label and contact links. Page copy, packages, FAQs and form
// options are NOT here — they live in the theme's `events` slice
// (src/lib/storefront/events-content.ts) and are edited in Craft Studio.

export const QUOTE_CTA_LABEL = "Request a quote";

export const SITE_NAV = [
  { label: "Pick & Press", to: "/pick-and-press" },
  { label: "Photo Booth", to: "/photo-booth" },
  { label: "Packages", to: "/packages" },
  { label: "Print Services", to: "/print-services" },
  { label: "Gallery", to: "/gallery" },
  { label: "About", to: "/about" },
] as const;

export const CONTACT = {
  messengerUrl: "https://m.me/61592717243439",
  email: "craftandcling.admin@gmail.com",
} as const;

export const SITE_URL = "https://craftandcling.shop";
