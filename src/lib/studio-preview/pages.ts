// Craft Studio live preview: the pages it can show, how a link clicked inside
// the preview maps to one of them, and which page each editor tab or panel
// brings up. Pure, so the editor and the preview frame share one rule set.

export const STUDIO_PREVIEW_PATH = "/studio-preview";

export const PREVIEW_PAGES = [
  { id: "home", label: "Home", path: "/" },
  { id: "pick-press", label: "Pick & Press", path: "/pick-and-press" },
  { id: "photo-booth", label: "Photo Booth", path: "/photo-booth" },
  { id: "packages", label: "Packages", path: "/packages" },
  { id: "print-services", label: "Print Services", path: "/print-services" },
  { id: "gallery", label: "Gallery", path: "/gallery" },
  { id: "about", label: "About", path: "/about" },
  { id: "quote", label: "Request a quote", path: "/quote" },
] as const;

export type PreviewPageId = (typeof PREVIEW_PAGES)[number]["id"];

export function isPreviewPageId(value: unknown): value is PreviewPageId {
  return typeof value === "string" && PREVIEW_PAGES.some((p) => p.id === value);
}

export function previewPagePath(id: PreviewPageId): string {
  return PREVIEW_PAGES.find((p) => p.id === id)?.path ?? "/";
}

function trimSlash(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname;
}

export type PreviewLink = {
  /** Page to show; null means "stay on the current page" (a #hash link). */
  page: PreviewPageId | null;
  service: string | null;
  package: string | null;
  hash: string | null;
};

/**
 * Where a link clicked inside the preview leads. Returns null for anything
 * the preview does not show (other sites, sign-in, the admin, the cart…):
 * the caller blocks those, so a click can never leave the editor.
 */
export function resolvePreviewLink(href: string, origin: string): PreviewLink | null {
  let url: URL;
  try {
    url = new URL(href, `${origin}${STUDIO_PREVIEW_PATH}`);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  const pathname = trimSlash(url.pathname);
  const hash = url.hash.length > 1 ? decodeURIComponent(url.hash.slice(1)) : null;
  if (pathname === STUDIO_PREVIEW_PATH) {
    return hash ? { page: null, service: null, package: null, hash } : null;
  }
  const page = PREVIEW_PAGES.find((p) => p.path === pathname);
  if (!page) return null;
  const service = page.id === "quote" ? url.searchParams.get("service") : null;
  const pkg = page.id === "quote" ? url.searchParams.get("package") : null;
  return {
    page: page.id,
    service: service ? service.slice(0, 40) : null,
    package: pkg ? pkg.slice(0, 80) : null,
    hash,
  };
}

/** What the preview should bring up for the editor's current context. */
export type PreviewTarget = { page?: PreviewPageId; scroll?: "top" | "footer" };

export const EVENTS_EDITOR_TABS = ["home", "services", "pick-press", "packages", "faq", "print", "form", "gallery"] as const;
export type EventsEditorTab = (typeof EVENTS_EDITOR_TABS)[number];

const EVENTS_TAB_PAGE: Record<EventsEditorTab, PreviewPageId> = {
  home: "home",
  services: "home",
  "pick-press": "pick-press",
  faq: "pick-press",
  packages: "packages",
  print: "print-services",
  form: "quote",
  gallery: "gallery",
};

export function previewTargetForEventsTab(tab: string): PreviewTarget | null {
  const page = (EVENTS_TAB_PAGE as Record<string, PreviewPageId | undefined>)[tab];
  return page ? { page } : null;
}

/** Theme Builder panels that move the preview; every other panel leaves it alone. */
export function previewTargetForThemePanel(panel: string | null): PreviewTarget | null {
  switch (panel) {
    case "pages":
      return { page: "about" };
    case "footer":
      return { scroll: "footer" };
    case "announcement":
    case "navigation":
      return { page: "home", scroll: "top" };
    default:
      return null;
  }
}
