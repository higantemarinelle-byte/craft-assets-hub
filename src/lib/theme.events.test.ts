import { describe, expect, it } from "vitest";
import { mergeTheme } from "./theme";
import { DEFAULT_EVENTS } from "./storefront/events-content";
import { validateThemeDraft } from "./storefront/tokens.validation";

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
    expect(events.home.steps[0]).toEqual({ title: "Choose", text: DEFAULT_EVENTS.home.steps[0]!.text });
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
});
