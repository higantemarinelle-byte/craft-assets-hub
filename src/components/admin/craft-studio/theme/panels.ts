// Theme Builder panels and how the ?panel= link value opens them.

export const THEME_PANELS = [
  "announcement",
  "navigation",
  "footer",
  "brand",
  "colors",
  "typography",
  "buttons",
  "layout",
  "presets",
  "pages",
  "commerce",
  "history",
] as const;

export type ThemePanelId = (typeof THEME_PANELS)[number];

/**
 * Maps ?panel= to a panel, or null for the sidebar menu. "homepage" and
 * "draft" used to open the old homepage panel, which no longer affects the
 * site, so they open the menu.
 */
export function themePanelFromSearch(panel: string | undefined): ThemePanelId | null {
  switch (panel) {
    case "theme":
      return "brand";
    case "announcement":
      return "announcement";
    case "history":
      return "history";
    default:
      return null;
  }
}
