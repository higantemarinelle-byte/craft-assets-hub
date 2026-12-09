// Events site content: the `events` slice of the theme.
// Defaults live here (the approved mockup's copy) so the site is complete
// with nothing saved. Craft Studio edits this slice through the normal
// draft -> publish flow; public pages read the published slice merged with
// these defaults. No prices anywhere: every package is "Request a quote".

import { z } from "zod";

export type ServiceKey = "pick-press" | "photo-booth" | "bundle" | "print" | "unsure";
export const SERVICE_KEYS: ServiceKey[] = ["pick-press", "photo-booth", "bundle", "print", "unsure"];

export type EventsPhotoSlot = { assetId: string | null; alt: string; caption: string };
export type EventsCard = { title: string; text: string; linkLabel: string };
/** A fixed photo spot. assetId null = the built-in photo for that spot. */
export type EventsImageSlot = { assetId: string | null; alt: string };
export type EventsStep = { title: string; text: string; assetId: string | null; alt: string };
export type EventsPackage = { id: string; name: string; tag: string; inclusions: string[]; enabled: boolean };
export type EventsFaq = { id: string; question: string; answer: string; enabled: boolean };
export type EventsPrintCard = { id: string; title: string; text: string; enabled: boolean };
export type EventsFormService = { key: ServiceKey; label: string; enabled: boolean };
export type EventsFormItem = { id: string; name: string; sizes: string[]; askDetail: boolean; enabled: boolean };
export type EventsGalleryPhoto = { id: string; assetId: string; alt: string; caption: string };

export type EventsContent = {
  home: {
    hero: {
      eyebrow: string;
      headline: string;
      body: string;
      primaryLabel: string;
      secondaryLabel: string;
      sticker: string;
      /** Three collage photos. assetId null = bundled photo for that slot. */
      collage: EventsPhotoSlot[];
    };
    servicesHeading: string;
    serviceCards: EventsCard[];
    stepsHeading: string;
    stepsLead: string;
    steps: EventsStep[];
    themeBlock: { heading: string; lead: string; body: string; photo: EventsImageSlot };
    /** Five photos in the homepage strip, in order. */
    strip: EventsImageSlot[];
    galleryHeading: string;
    printTeaser: { heading: string; text: string; linkLabel: string };
    serviceArea: string;
    cta: { heading: string; text: string; buttonLabel: string };
  };
  pages: {
    pickPress: { photo: EventsImageSlot };
  };
  packages: {
    intro: string;
    pickPress: EventsPackage[];
    pickPressNote: string;
    photoBooth: EventsPackage[];
    bundle: { tag: string; title: string; text: string };
  };
  faqs: EventsFaq[];
  printServices: EventsPrintCard[];
  form: {
    eventTypes: string[];
    services: EventsFormService[];
    items: EventsFormItem[];
    prints: string[];
  };
  gallery: {
    intro: string;
    /** Empty = the 10 bundled photos. */
    photos: EventsGalleryPhoto[];
  };
};

/** Bundled photo used for each collage slot when no asset is chosen. */
export const COLLAGE_BUNDLED = ["04", "06", "03"] as const;
/** Bundled photos for the three "How it works" steps. */
export const STEP_BUNDLED = ["03", "04", "05"] as const;
/** Bundled photos in the homepage strip. */
export const STRIP_BUNDLED: Array<{ id: string; alt: string }> = [
  { id: "06", alt: "A team member using the heat press" },
  { id: "07", alt: "Helping a guest choose designs" },
  { id: "08", alt: "Finished totes with names" },
  { id: "10", alt: "A guest choosing designs" },
  { id: "04", alt: "Guests arranging designs on totes" },
];
/** Bundled photo beside "Designed around your theme" on the homepage. */
export const THEME_BLOCK_BUNDLED = "09";
/** Bundled photo at the top of the Pick & Press page. */
export const PICK_PRESS_BUNDLED = "02";

/** Longest photo description the Studio accepts. */
export const PHOTO_ALT_MAX = 200;

/** Description a step photo gets when the owner has not written one, cut at
 *  a word with "…" when the step's wording is longer than the limit. */
export function stepPhotoAlt(index: number, step: { title: string; text: string }): string {
  const full = `Step ${index + 1}, ${step.title}: ${step.text}`.trim();
  if (full.length <= PHOTO_ALT_MAX) return full;
  const cut = full.slice(0, PHOTO_ALT_MAX - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Bundled gallery, shown while no gallery photos are chosen in Craft Studio. */
export const BUNDLED_GALLERY: Array<{ id: string; caption: string }> = [
  { id: "01", caption: "Guests with their finished totes" },
  { id: "02", caption: "The booth during the party" },
  { id: "03", caption: "Picking designs from the trays" },
  { id: "04", caption: "Arranging designs on totes" },
  { id: "05", caption: "Pressed on the spot" },
  { id: "06", caption: "The heat press in use" },
  { id: "07", caption: "Our team helping a guest" },
  { id: "08", caption: "Finished totes with names" },
  { id: "09", caption: "The themed booth setup" },
  { id: "10", caption: "Choosing designs" },
];

const SERVICE_AREA =
  "Based in Angeles, Pampanga. Events outside Angeles may include a travel fee, which we confirm in your quote.";

const DEFAULT_STEP_TEXT = [
  { title: "Pick", text: "Guests choose their item and designs from trays made for your event, plus letters for a name." },
  { title: "Arrange", text: "They lay out the designs on their tote, shirt, cap or pouch." },
  { title: "Press", text: "Our team heat-presses it on the spot, ready to take home." },
];

export const DEFAULT_EVENTS: EventsContent = {
  home: {
    hero: {
      eyebrow: "Pick & Press booth",
      headline: "Souvenirs your guests make on the spot",
      body: "Guests choose an item and their designs, and our team presses it right there at your event. Every piece is designed around your theme.",
      primaryLabel: "Request a quote",
      secondaryLabel: "See how it works",
      sticker: "Designed around your theme",
      collage: [
        { assetId: null, alt: "Guests arranging designs on their totes", caption: "Make it yours" },
        { assetId: null, alt: "Our team pressing a tote on the spot", caption: "Pressed on the spot" },
        { assetId: null, alt: "A guest picking designs from the trays", caption: "Pick your designs" },
      ],
    },
    servicesHeading: "Three ways to make your event memorable",
    serviceCards: [
      { title: "Pick & Press booth", text: "Guests pick a tote, shirt, cap or pouch and their designs. We press it while they wait.", linkLabel: "About Pick & Press" },
      { title: "Photo booth", text: "Instant 4R prints or half-4R strips, with a print layout matched to your theme.", linkLabel: "About the photo booth" },
      { title: "Bundle", text: "Both at the same event, planned and run by one team.", linkLabel: "See packages" },
    ],
    stepsHeading: "How Pick & Press works",
    stepsLead: "Simple for your guests, handled by our team from setup to pack-down.",
    steps: DEFAULT_STEP_TEXT.map((step, i) => ({ ...step, assetId: null, alt: stepPhotoAlt(i, step) })),
    themeBlock: {
      heading: "Designed around your theme",
      lead: "Monster trucks, princesses, company colours: we design the souvenir artwork and dress the booth to match your event, so every take-home piece fits the day.",
      body: "Tell us your theme when you request a quote. Not sure yet? That's fine, we can help.",
      photo: {
        assetId: null,
        alt: "The Pick & Press booth with a monster-truck themed table cover, heat press and design trays",
      },
    },
    strip: STRIP_BUNDLED.map((p) => ({ assetId: null, alt: p.alt })),
    galleryHeading: "From a recent event",
    printTeaser: {
      heading: "Also from Craft & Cling: print services",
      text: "Shirt printing, business cards, IDs and brochures for your team, school or business.",
      linkLabel: "See print services",
    },
    serviceArea: SERVICE_AREA,
    cta: {
      heading: "Planning an event?",
      text: "Tell us the date and theme and we'll reply with availability and a quote.",
      buttonLabel: "Request a quote",
    },
  },
  pages: {
    pickPress: {
      photo: {
        assetId: null,
        alt: "Guests gathered around the Pick & Press booth while a staff member shows a finished tote",
      },
    },
  },
  packages: {
    intro: "Pick a starting point and we'll tailor the quote to your event. Prices depend on your date, guest count, items and location.",
    pickPress: [
      { id: "pp-essentials", name: "Essentials", tag: "", enabled: true, inclusions: ["Up to 3 hours", "50 souvenirs", "1 item type", "15 designs matched to your theme", "3 staff", "Basic setup"] },
      { id: "pp-signature", name: "Signature", tag: "Includes your logo and signage", enabled: true, inclusions: ["Up to 4 hours", "100 souvenirs", "Up to 2 item types", "15 designs including your logo", "4 staff", "Branded signage"] },
      { id: "pp-custom", name: "Custom", tag: "", enabled: true, inclusions: ["For larger events", "More item types or souvenirs", "Designed around your plan"] },
    ],
    pickPressNote: "Minimum 50 souvenirs. Add-ons: extra hour, extra souvenirs, extra item type.",
    photoBooth: [
      { id: "pb-classic", name: "Classic", tag: "", enabled: true, inclusions: ["2 hours", "1 staff", "4R prints or half-4R strips", "Layout matched to your theme", "Backdrop and props"] },
      { id: "pb-extended", name: "Extended", tag: "", enabled: true, inclusions: ["3 hours", "2 staff", "4R prints or half-4R strips", "Layout matched to your theme", "Backdrop and props"] },
    ],
    bundle: {
      tag: "Bundle",
      title: "Pick & Press + photo booth",
      text: "Any Pick & Press package with any photo booth package at the same event, planned and run by one team.",
    },
  },
  faqs: [
    { id: "faq-area", question: "Where do you serve?", answer: SERVICE_AREA, enabled: true },
    { id: "faq-book", question: "How do I book?", answer: "Send your event details and we'll reply with availability and a quote. Your date is reserved once your booking is confirmed.", enabled: true },
    { id: "faq-pay", question: "How does payment work?", answer: "Payment terms are set out in your quote.", enabled: true },
    { id: "faq-lead", question: "How early should I book?", answer: "Book as early as you can. We prepare your designs and souvenirs before the event day.", enabled: true },
  ],
  printServices: [
    { id: "print-shirts", title: "Shirt printing", text: "Shirts for teams, events, schools and staff.", enabled: true },
    { id: "print-cards", title: "Business cards", text: "Cards that match your brand.", enabled: true },
    { id: "print-ids", title: "IDs", text: "Staff, school and event IDs.", enabled: true },
    { id: "print-brochures", title: "Brochures", text: "Brochures and flyers for your business.", enabled: true },
  ],
  form: {
    eventTypes: ["Birthday", "Wedding", "Debut", "Christening", "Corporate event", "School event", "Other"],
    services: [
      { key: "pick-press", label: "Pick & Press", enabled: true },
      { key: "photo-booth", label: "Photo booth", enabled: true },
      { key: "bundle", label: "Bundle", enabled: true },
      { key: "print", label: "Print services", enabled: true },
      { key: "unsure", label: "Not sure yet", enabled: true },
    ],
    items: [
      { id: "item-tote", name: "Tote bag", sizes: ["8 x 10", "9 x 10", "10 x 12", "12 x 14", "13 x 15", "14 x 16", "15 x 18"], askDetail: false, enabled: true },
      { id: "item-pouch", name: "Pouch", sizes: ["4 x 3", "6 x 4", "7 x 5", "8 x 4", "8 x 6", "9 x 7"], askDetail: false, enabled: true },
      { id: "item-shirt", name: "Shirt", sizes: [], askDetail: false, enabled: true },
      { id: "item-cap", name: "Cap", sizes: [], askDetail: false, enabled: true },
      { id: "item-other", name: "Something else", sizes: [], askDetail: true, enabled: true },
    ],
    prints: ["Standard print", "Photo print with standee", "Magnetic photo print"],
  },
  gallery: {
    intro: "A monster-truck birthday, November 2026.",
    photos: [],
  },
};

// ---------- merge ----------

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Field-by-field merge: objects recurse, a saved list replaces the default
 *  list, a saved value of the wrong type falls back to the default. */
function mergeDeep<T>(def: T, val: unknown): T {
  if (Array.isArray(def)) return (Array.isArray(val) ? val : def) as T;
  if (isPlainObject(def)) {
    const out: Record<string, unknown> = { ...def };
    if (isPlainObject(val)) {
      for (const k of Object.keys(def)) out[k] = mergeDeep((def as Record<string, unknown>)[k], val[k]);
    }
    return out as T;
  }
  if (val === undefined || val === null) return def;
  return (typeof val === typeof def ? val : def) as T;
}

/** Lists with a fixed number of slots (cards, steps, collage) merge slot by
 *  slot so a short or partial saved list never leaves a hole on the page. */
function mergeFixed<T extends Record<string, unknown>>(def: T[], val: unknown): T[] {
  const arr = Array.isArray(val) ? val : [];
  return def.map((d, i) => {
    const v = arr[i];
    if (!isPlainObject(v)) return d;
    const out: Record<string, unknown> = { ...d };
    for (const k of Object.keys(d)) {
      const dv = d[k];
      const vv = v[k];
      // A null default is a photo's asset ID: keep a saved ID, drop anything else.
      if (dv === null) out[k] = typeof vv === "string" && UUID_RE.test(vv) ? vv : null;
      else if (typeof vv === typeof dv) out[k] = vv;
    }
    return out as T;
  });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One photo spot, merged like a one-item fixed list (see mergeFixed). */
function mergeSlot<T extends Record<string, unknown>>(def: T, val: unknown): T {
  return mergeFixed([def], [val])[0] ?? def;
}

export function mergeEvents(partial: unknown): EventsContent {
  const p = isPlainObject(partial) ? partial : {};
  const merged = mergeDeep(DEFAULT_EVENTS, p);
  const home = isPlainObject(p["home"]) ? p["home"] : {};
  const hero = isPlainObject(home["hero"]) ? home["hero"] : {};
  merged.home.hero.collage = mergeFixed(DEFAULT_EVENTS.home.hero.collage, hero["collage"]);
  merged.home.serviceCards = mergeFixed(DEFAULT_EVENTS.home.serviceCards, home["serviceCards"]);
  const savedSteps = Array.isArray(home["steps"]) ? home["steps"] : [];
  merged.home.steps = mergeFixed(DEFAULT_EVENTS.home.steps, savedSteps).map((step, i) => {
    // Until a description is saved, it follows the step's own title and text.
    const saved = savedSteps[i];
    return isPlainObject(saved) && typeof saved["alt"] === "string" ? step : { ...step, alt: stepPhotoAlt(i, step) };
  });
  // Photo spots default to null, which mergeDeep cannot tell from "wrong type".
  const themeBlock = isPlainObject(home["themeBlock"]) ? home["themeBlock"] : {};
  merged.home.themeBlock = {
    ...merged.home.themeBlock,
    photo: mergeSlot(DEFAULT_EVENTS.home.themeBlock.photo, themeBlock["photo"]),
  };
  merged.home.strip = mergeFixed(DEFAULT_EVENTS.home.strip, home["strip"]);
  const pages = isPlainObject(p["pages"]) ? p["pages"] : {};
  const pickPress = isPlainObject(pages["pickPress"]) ? pages["pickPress"] : {};
  merged.pages = { pickPress: { photo: mergeSlot(DEFAULT_EVENTS.pages.pickPress.photo, pickPress["photo"]) } };
  // Services are a fixed set of keys; saved labels and switches apply by key.
  const savedServices = Array.isArray(merged.form.services) ? merged.form.services : [];
  merged.form.services = DEFAULT_EVENTS.form.services.map((d) => {
    const s = savedServices.find((x) => isPlainObject(x) && x["key"] === d.key) as Partial<EventsFormService> | undefined;
    return {
      key: d.key,
      label: typeof s?.label === "string" && s.label.trim() ? s.label : d.label,
      enabled: typeof s?.enabled === "boolean" ? s.enabled : d.enabled,
    };
  });
  return merged;
}

// ---------- validation (used by validateThemeDraft) ----------

const short = z.string().trim().max(120);
const body = z.string().trim().max(600);
const id = z.string().trim().min(1).max(64);

const photoSlot = z.object({
  assetId: z.string().uuid().nullable(),
  alt: z.string().trim().max(200),
  caption: short,
});
const imageSlot = z.object({
  assetId: z.string().uuid().nullable(),
  alt: z.string().trim().max(200),
});
const pkg = z.object({
  id,
  name: short.min(1),
  tag: short,
  inclusions: z.array(short.min(1)).max(12),
  enabled: z.boolean(),
});

export const eventsSchema = z.object({
  home: z.object({
    hero: z.object({
      eyebrow: short,
      headline: short.min(1),
      body,
      primaryLabel: short.min(1),
      secondaryLabel: short.min(1),
      sticker: short,
      collage: z.array(photoSlot).max(3),
    }),
    servicesHeading: short,
    serviceCards: z.array(z.object({ title: short.min(1), text: body, linkLabel: short })).max(3),
    stepsHeading: short,
    stepsLead: body,
    steps: z.array(z.object({ title: short.min(1), text: body }).merge(imageSlot)).max(3),
    themeBlock: z.object({ heading: short, lead: body, body, photo: imageSlot }),
    strip: z.array(imageSlot).max(5),
    galleryHeading: short,
    printTeaser: z.object({ heading: short, text: body, linkLabel: short }),
    serviceArea: body,
    cta: z.object({ heading: short, text: body, buttonLabel: short.min(1) }),
  }),
  pages: z.object({ pickPress: z.object({ photo: imageSlot }) }),
  packages: z.object({
    intro: body,
    pickPress: z.array(pkg).max(12),
    pickPressNote: body,
    photoBooth: z.array(pkg).max(12),
    bundle: z.object({ tag: short, title: short, text: body }),
  }),
  faqs: z.array(z.object({ id, question: short.min(1), answer: body.min(1), enabled: z.boolean() })).max(30),
  printServices: z.array(z.object({ id, title: short.min(1), text: body, enabled: z.boolean() })).max(12),
  form: z.object({
    eventTypes: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
    services: z
      .array(z.object({ key: z.enum(["pick-press", "photo-booth", "bundle", "print", "unsure"]), label: z.string().trim().min(1).max(80), enabled: z.boolean() }))
      .max(5),
    items: z
      .array(
        z.object({
          id,
          name: z.string().trim().min(1).max(80),
          sizes: z.array(z.string().trim().min(1).max(40)).max(20),
          askDetail: z.boolean(),
          enabled: z.boolean(),
        }),
      )
      .max(20),
    prints: z.array(z.string().trim().min(1).max(80)).max(10),
  }),
  gallery: z.object({
    intro: body,
    photos: z.array(z.object({ id, assetId: z.string().uuid(), alt: z.string().trim().max(200), caption: short })).max(60),
  }),
});

export function enabledPackages(list: EventsPackage[]): EventsPackage[] {
  return list.filter((p) => p.enabled);
}
