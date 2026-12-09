import { describe, expect, it, vi } from "vitest";
import { sendQuoteRequest } from "@/components/site/events/quote-submit";
import { themePanelFromSearch } from "@/components/admin/craft-studio/theme/panels";
import { CRAFT_GROUPS } from "@/lib/craft-studio";
import { canOpenStudioPreview, resolveStudioPreviewAccess } from "./access";
import { PREVIEW_FORM_NOTE } from "./context";
import { STUDIO_PREVIEW_CHANNEL, isTrustedStudioMessage, parseEditorMessage, parseFrameMessage } from "./messages";
import { PREVIEW_PAGES, previewTargetForEventsTab, previewTargetForThemePanel, resolvePreviewLink } from "./pages";

const ORIGIN = "https://craftandcling.shop";
const OWNER = { id: "u1", email: "mhigante@gmail.com" };

describe("preview messages are accepted only from the editor on this site", () => {
  const parent = { name: "parent" };
  const good = { origin: ORIGIN, source: parent, data: { channel: STUDIO_PREVIEW_CHANNEL, type: "draft", theme: {} } };

  it("accepts a message from the parent window on the same origin", () => {
    expect(isTrustedStudioMessage(good, ORIGIN, parent)).toBe(true);
  });

  it("rejects another origin, even from the parent window", () => {
    expect(isTrustedStudioMessage({ ...good, origin: "https://evil.example" }, ORIGIN, parent)).toBe(false);
    expect(isTrustedStudioMessage({ ...good, origin: "https://craftandcling.shop.evil.example" }, ORIGIN, parent)).toBe(false);
    expect(isTrustedStudioMessage({ ...good, origin: "null" }, "null", parent)).toBe(false);
  });

  it("rejects a sender that is not the parent window", () => {
    expect(isTrustedStudioMessage({ ...good, source: { name: "other" } }, ORIGIN, parent)).toBe(false);
    expect(isTrustedStudioMessage({ ...good, source: null }, ORIGIN, parent)).toBe(false);
    expect(isTrustedStudioMessage({ ...good, source: null }, ORIGIN, null)).toBe(false);
  });

  it("rejects messages without the preview channel tag", () => {
    expect(isTrustedStudioMessage({ ...good, data: { type: "draft", theme: {} } }, ORIGIN, parent)).toBe(false);
    expect(isTrustedStudioMessage({ ...good, data: "draft" }, ORIGIN, parent)).toBe(false);
  });

  it("only understands the known message shapes", () => {
    expect(parseEditorMessage({ type: "draft", theme: { events: {} } })).toEqual({ type: "draft", theme: { events: {} } });
    expect(parseEditorMessage({ type: "draft", theme: "x" })).toBeNull();
    expect(parseEditorMessage({ type: "show", page: "packages" })).toEqual({ type: "show", page: "packages", scroll: null });
    expect(parseEditorMessage({ type: "show", scroll: "footer" })).toEqual({ type: "show", page: null, scroll: "footer" });
    expect(parseEditorMessage({ type: "show", page: "checkout" })).toBeNull();
    expect(parseEditorMessage({ type: "save" })).toBeNull();
    expect(parseFrameMessage({ type: "ready" })).toEqual({ type: "ready" });
    expect(parseFrameMessage({ type: "page", page: "quote" })).toEqual({ type: "page", page: "quote" });
    expect(parseFrameMessage({ type: "page", page: "/portal-admin" })).toBeNull();
  });
});

describe("the quote form never sends from the preview", () => {
  const payload = { name: "TEST" };

  it("does not call submitEventQuote in the preview", async () => {
    const submitEventQuote = vi.fn(async () => ({ ok: true as const, reference: "EQ-TEST-0000" }));
    const result = await sendQuoteRequest({ preview: true, submit: submitEventQuote, payload });
    expect(submitEventQuote).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: false, error: PREVIEW_FORM_NOTE, previewOnly: true });
    expect(PREVIEW_FORM_NOTE).toBe("Preview only. This form doesn't send from here.");
  });

  it("still sends on the public site", async () => {
    const submitEventQuote = vi.fn(async () => ({ ok: true as const, reference: "EQ-TEST-0000" }));
    const result = await sendQuoteRequest({ preview: false, submit: submitEventQuote, payload });
    expect(submitEventQuote).toHaveBeenCalledExactlyOnceWith({ data: payload });
    expect(result).toEqual({ ok: true, reference: "EQ-TEST-0000" });
  });
});

describe("the preview route is owner-only", () => {
  it("needs both the owner role and an owner email", () => {
    expect(canOpenStudioPreview(OWNER, ["owner"])).toBe(true);
    expect(canOpenStudioPreview(OWNER, ["employee"])).toBe(false);
    expect(canOpenStudioPreview(OWNER, [])).toBe(false);
    expect(canOpenStudioPreview({ email: "staff@example.com" }, ["owner"])).toBe(false);
    expect(canOpenStudioPreview(null, ["owner"])).toBe(false);
  });

  it("redirects signed-out visitors without looking up roles", async () => {
    const getRoles = vi.fn(async () => ["owner"]);
    expect(await resolveStudioPreviewAccess({ getUser: async () => null, getRoles })).toBe("redirect");
    expect(getRoles).not.toHaveBeenCalled();
  });

  it("allows the owner and redirects everyone else", async () => {
    expect(await resolveStudioPreviewAccess({ getUser: async () => OWNER, getRoles: async () => ["owner"] })).toBe("allow");
    expect(await resolveStudioPreviewAccess({ getUser: async () => OWNER, getRoles: async () => ["employee"] })).toBe("redirect");
    expect(
      await resolveStudioPreviewAccess({ getUser: async () => ({ id: "u2", email: "customer@example.com" }), getRoles: async () => ["owner"] }),
    ).toBe("redirect");
  });

  it("redirects when the sign-in or role lookup fails", async () => {
    const fail = async () => {
      throw new Error("network");
    };
    expect(await resolveStudioPreviewAccess({ getUser: fail, getRoles: async () => ["owner"] })).toBe("redirect");
    expect(await resolveStudioPreviewAccess({ getUser: async () => OWNER, getRoles: fail })).toBe("redirect");
  });
});

describe("editor context picks the preview page", () => {
  it.each([
    ["home", "home"],
    ["services", "home"],
    ["pick-press", "pick-press"],
    ["faq", "pick-press"],
    ["packages", "packages"],
    ["print", "print-services"],
    ["form", "quote"],
    ["gallery", "gallery"],
  ])("Events editor tab %s shows %s", (tab, page) => {
    expect(previewTargetForEventsTab(tab)).toEqual({ page });
  });

  it("Theme Builder panels move the preview only where asked", () => {
    expect(previewTargetForThemePanel("pages")).toEqual({ page: "about" });
    expect(previewTargetForThemePanel("footer")).toEqual({ scroll: "footer" });
    expect(previewTargetForThemePanel("announcement")).toEqual({ page: "home", scroll: "top" });
    expect(previewTargetForThemePanel("navigation")).toEqual({ page: "home", scroll: "top" });
    for (const panel of ["brand", "colors", "typography", "buttons", "layout", "presets", "commerce", "history", null]) {
      expect(previewTargetForThemePanel(panel)).toBeNull();
    }
  });

  it("offers exactly the eight site pages", () => {
    expect(PREVIEW_PAGES.map((p) => p.label)).toEqual([
      "Home", "Pick & Press", "Photo Booth", "Packages", "Print Services", "Gallery", "About", "Request a quote",
    ]);
  });

  it("old homepage links open the Theme Builder menu, not a homepage panel", () => {
    expect(themePanelFromSearch("homepage")).toBeNull();
    expect(themePanelFromSearch("draft")).toBeNull();
    expect(themePanelFromSearch(undefined)).toBeNull();
    expect(themePanelFromSearch("theme")).toBe("brand");
    expect(themePanelFromSearch("announcement")).toBe("announcement");
    expect(themePanelFromSearch("history")).toBe("history");
    const links = CRAFT_GROUPS.flatMap((g) => [g.primary, ...g.links]);
    expect(links.some((l) => l.href.includes("panel=homepage"))).toBe(false);
  });
});

describe("links clicked inside the preview stay inside it", () => {
  it("maps site links to preview pages", () => {
    expect(resolvePreviewLink("/", ORIGIN)?.page).toBe("home");
    expect(resolvePreviewLink("/packages", ORIGIN)?.page).toBe("packages");
    expect(resolvePreviewLink("/gallery/", ORIGIN)?.page).toBe("gallery");
    expect(resolvePreviewLink(`${ORIGIN}/about`, ORIGIN)?.page).toBe("about");
    expect(resolvePreviewLink("/pick-and-press#how", ORIGIN)).toEqual({ page: "pick-press", service: null, package: null, hash: "how" });
    expect(resolvePreviewLink("/quote?service=bundle&package=Signature", ORIGIN)).toEqual({
      page: "quote", service: "bundle", package: "Signature", hash: null,
    });
    expect(resolvePreviewLink("#how", ORIGIN)).toEqual({ page: null, service: null, package: null, hash: "how" });
  });

  it("blocks everything else", () => {
    for (const href of ["/auth", "/portal-admin", "/cart", "/privacy", "/quote/thanks", "https://m.me/61592717243439", "mailto:craftandcling.admin@gmail.com", "//evil.example/packages", "javascript:alert(1)", ""]) {
      expect(resolvePreviewLink(href, ORIGIN)).toBeNull();
    }
  });
});
