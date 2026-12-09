import { describe, expect, it } from "vitest";
import { mergeTheme } from "./theme";
import { DEFAULT_EVENTS } from "./storefront/events-content";
import { validateThemeDraft } from "./storefront/tokens.validation";
import { extractAssetRefs } from "./storefront/asset-usage";

const ID = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe("events content in the theme", () => {
  it("falls back to the built-in content when a saved theme has no events", () => {
    expect(mergeTheme({ brand: { name: "Craft & Cling" } }).events).toEqual(DEFAULT_EVENTS);
    expect(mergeTheme(undefined).events).toEqual(DEFAULT_EVENTS);
  });

  it("keeps saved fields and fills the rest from the built-in content", () => {
    const events = mergeTheme({ events: { home: { hero: { headline: "Party favours, made live" } } } }).events;
    expect(events.home.hero.headline).toBe("Party favours, made live");
    expect(events.home.hero.body).toBe(DEFAULT_EVENTS.home.hero.body);
    expect(events.packages.pickPress).toEqual(DEFAULT_EVENTS.packages.pickPress);
  });

  it("uses a saved list as saved, including an empty one", () => {
    const events = mergeTheme({ events: { faqs: [], form: { prints: ["Standard print"] } } }).events;
    expect(events.faqs).toEqual([]);
    expect(events.form.prints).toEqual(["Standard print"]);
    expect(events.form.eventTypes).toEqual(DEFAULT_EVENTS.form.eventTypes);
  });

  it("always has three steps, three service cards and three collage photos", () => {
    const events = mergeTheme({ events: { home: { steps: [{ title: "Choose" }], serviceCards: [], hero: { collage: [{ caption: "Hi" }] } } } }).events;
    expect(events.home.steps).toHaveLength(3);
    expect(events.home.steps[0]).toEqual({
      title: "Choose",
      text: DEFAULT_EVENTS.home.steps[0]!.text,
      assetId: null,
      alt: `Step 1, Choose: ${DEFAULT_EVENTS.home.steps[0]!.text}`,
    });
    expect(events.home.serviceCards).toEqual(DEFAULT_EVENTS.home.serviceCards);
    expect(events.home.hero.collage).toHaveLength(3);
    expect(events.home.hero.collage[0]!.caption).toBe("Hi");
  });

  it("keeps the five fixed services, applying saved labels and switches", () => {
    const events = mergeTheme({ events: { form: { services: [{ key: "print", label: "Printing", enabled: false }] } } }).events;
    expect(events.form.services.map((s) => s.key)).toEqual(["pick-press", "photo-booth", "bundle", "print", "unsure"]);
    expect(events.form.services.find((s) => s.key === "print")).toEqual({ key: "print", label: "Printing", enabled: false });
  });

  it("survives a round trip through the Studio draft check", () => {
    const draft = mergeTheme(undefined);
    const result = validateThemeDraft(structuredClone(draft));
    expect(result.ok).toBe(true);
    if (result.ok) expect(mergeTheme(result.draft).events).toEqual(DEFAULT_EVENTS);
  });

  it("rejects over-limit lists and text when saving a draft", () => {
    const base = mergeTheme(undefined);
    const tooManyFaqs = structuredClone(base);
    tooManyFaqs.events.faqs = Array.from({ length: 31 }, (_, i) => ({ id: `f${i}`, question: "Q", answer: "A", enabled: true }));
    expect(validateThemeDraft(tooManyFaqs).ok).toBe(false);

    const tooManySizes = structuredClone(base);
    tooManySizes.events.form.items[0]!.sizes = Array(21).fill("8 x 10");
    expect(validateThemeDraft(tooManySizes).ok).toBe(false);

    const longHeadline = structuredClone(base);
    longHeadline.events.home.hero.headline = "x".repeat(121);
    expect(validateThemeDraft(longHeadline).ok).toBe(false);
  });

  it("has no price field anywhere in the events content", () => {
    expect(JSON.stringify(DEFAULT_EVENTS)).not.toMatch(/"price"|₱|PHP|\$\d/);
  });

  it("keeps a photo chosen for every swappable photo spot", () => {
    const events = mergeTheme({
      events: {
        home: {
          steps: [{ assetId: ID(1) }, {}, { assetId: ID(2), alt: "Pressing a cap" }],
          themeBlock: { photo: { assetId: ID(3), alt: "Our booth" } },
          strip: [{ assetId: ID(4) }, {}, {}, {}, { assetId: ID(5), alt: "Totes" }],
        },
        pages: { pickPress: { photo: { assetId: ID(6) } } },
      },
    }).events;
    expect(events.home.steps.map((s) => s.assetId)).toEqual([ID(1), null, ID(2)]);
    expect(events.home.steps[2]!.alt).toBe("Pressing a cap");
    expect(events.home.themeBlock.photo).toEqual({ assetId: ID(3), alt: "Our booth" });
    expect(events.home.themeBlock.heading).toBe(DEFAULT_EVENTS.home.themeBlock.heading);
    expect(events.home.strip.map((s) => s.assetId)).toEqual([ID(4), null, null, null, ID(5)]);
    expect(events.home.strip[1]!.alt).toBe(DEFAULT_EVENTS.home.strip[1]!.alt);
    expect(events.home.strip[4]!.alt).toBe("Totes");
    expect(events.pages.pickPress.photo).toEqual({ assetId: ID(6), alt: DEFAULT_EVENTS.pages.pickPress.photo.alt });
  });

  it("shows the built-in photos when a saved theme predates the photo spots", () => {
    const events = mergeTheme({ events: { home: { hero: { headline: "Hi" }, themeBlock: { heading: "Your theme" } } } }).events;
    expect(events.home.steps).toEqual(DEFAULT_EVENTS.home.steps);
    expect(events.home.themeBlock.photo).toEqual(DEFAULT_EVENTS.home.themeBlock.photo);
    expect(events.home.themeBlock.heading).toBe("Your theme");
    expect(events.home.strip).toEqual(DEFAULT_EVENTS.home.strip);
    expect(events.home.strip).toHaveLength(5);
    expect(events.pages).toEqual(DEFAULT_EVENTS.pages);
    expect(JSON.stringify(DEFAULT_EVENTS)).not.toContain(ID(1));
  });

  it("falls back to the built-in photo when a saved photo ID is not valid", () => {
    const events = mergeTheme({
      events: {
        home: {
          steps: [{ assetId: "not-an-id" }],
          themeBlock: { photo: { assetId: 42 } },
          strip: [{ assetId: "" }, { assetId: { id: ID(1) } }],
          hero: { collage: [{ assetId: "nope" }] },
        },
        pages: { pickPress: { photo: { assetId: "javascript:alert(1)" } } },
      },
    }).events;
    expect(events.home.steps[0]!.assetId).toBeNull();
    expect(events.home.themeBlock.photo.assetId).toBeNull();
    expect(events.home.strip.map((s) => s.assetId)).toEqual([null, null, null, null, null]);
    expect(events.home.hero.collage[0]!.assetId).toBeNull();
    expect(events.pages.pickPress.photo.assetId).toBeNull();
  });

  it("keeps the step photos when only the step wording is saved again", () => {
    const first = mergeTheme({ events: { home: { steps: [{ assetId: ID(1), alt: "Trays of designs" }] } } });
    first.events.home.steps[0]!.title = "Choose";
    first.events.home.steps[1]!.text = "Lay them out your way.";
    const result = validateThemeDraft(structuredClone(first));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const again = mergeTheme(result.draft).events;
    expect(again.home.steps[0]).toMatchObject({ title: "Choose", assetId: ID(1), alt: "Trays of designs" });
    expect(again.home.steps[1]!.text).toBe("Lay them out your way.");
  });

  it("describes a step photo from the step's own wording until a description is saved", () => {
    const events = mergeTheme({ events: { home: { steps: [{ title: "Choose", text: "Pick a design." }] } } }).events;
    expect(events.home.steps[0]!.alt).toBe("Step 1, Choose: Pick a design.");
    expect(events.home.steps[1]!.alt).toBe(`Step 2, Arrange: ${DEFAULT_EVENTS.home.steps[1]!.text}`);
  });

  it("keeps a generated step photo description within 200 characters so a long step still saves", () => {
    const text = `${"Guests choose their designs ".repeat(22)}`.slice(0, 600).trim();
    expect(text.length).toBeGreaterThan(590);
    const merged = mergeTheme({ events: { home: { steps: [{ title: "Pick", text }] } } });
    const alt = merged.events.home.steps[0]!.alt;
    expect(alt.length).toBeLessThanOrEqual(200);
    expect(alt.startsWith("Step 1, Pick: Guests choose")).toBe(true);
    expect(alt.endsWith("…")).toBe(true);
    expect(alt).not.toMatch(/\s…$/);
    expect(text.startsWith(alt.slice("Step 1, Pick: ".length, -1))).toBe(true);
    expect(alt.at(-2)).toMatch(/[a-z]/);

    const result = validateThemeDraft(structuredClone(merged));
    expect(result.ok).toBe(true);
    if (result.ok) expect(mergeTheme(result.draft).events.home.steps[0]).toMatchObject({ text, alt });
  });

  it("rejects a sixth strip photo and a malformed photo ID when saving a draft", () => {
    const base = mergeTheme(undefined);
    const sixth = structuredClone(base);
    sixth.events.home.strip.push({ assetId: null, alt: "Extra" });
    expect(validateThemeDraft(sixth).ok).toBe(false);
    const badId = structuredClone(base);
    badId.events.pages.pickPress.photo.assetId = "not-an-id";
    expect(validateThemeDraft(badId).ok).toBe(false);
  });

  it("tracks where each chosen photo is used", () => {
    const theme = mergeTheme({
      events: {
        home: { steps: [{}, { assetId: ID(1) }], themeBlock: { photo: { assetId: ID(2) } }, strip: [{}, {}, { assetId: ID(3) }] },
        pages: { pickPress: { photo: { assetId: ID(4) } } },
      },
    });
    const paths = Object.fromEntries(extractAssetRefs(theme).map((r) => [r.field_path, r.assetId]));
    expect(paths).toEqual({
      "events.home.steps.1.assetId": ID(1),
      "events.home.themeBlock.photo.assetId": ID(2),
      "events.home.strip.2.assetId": ID(3),
      "events.pages.pickPress.photo.assetId": ID(4),
    });
  });
});
