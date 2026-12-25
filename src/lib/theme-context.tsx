import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminGetTheme } from "./theme.functions";
import { DEFAULT_THEME, mergeTheme, type Theme } from "./theme";
import { useAuth } from "./auth";
import { designTokensToCssVariables } from "./storefront/tokens";
import { buildGoogleFontsHref } from "./storefront/fonts";
import { themeQueryKeys } from "./theme-query-keys";
import { publishedThemeQuery } from "./theme-query";

type PublishedStatus = "loading" | "ok" | "empty" | "error";
type ThemeCtxValue = {
  theme: Theme;
  isDraftPreview: boolean;
  publishedStatus: PublishedStatus;
  publishedAt: string | null;
};
const ThemeCtx = createContext<ThemeCtxValue>({
  theme: DEFAULT_THEME,
  isDraftPreview: false,
  publishedStatus: "loading",
  publishedAt: null,
});

function useIsDraftPreview() {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("theme") === "draft";
  } catch {
    return false;
  }
}

function useTokensCss(tokens: Theme["tokens"]): string {
  return useMemo(() => {
    const vars = designTokensToCssVariables(tokens);
    const lines = Object.entries(vars).map(([k, v]) => `${k}: ${v};`).join("\n  ");
    return `.storefront-theme {\n  ${lines}\n}`;
  }, [tokens]);
}

/** Loads Google Fonts for the selected typography — only what's needed. */
function useThemeFonts(tokens: Theme["tokens"], linkId: string) {
  const { headingFont, bodyFont } = tokens.typography;
  useEffect(() => {
    if (typeof document === "undefined") return;
    const href = buildGoogleFontsHref([headingFont, bodyFont]);
    if (!href) return;
    const existing = document.getElementById(linkId) as HTMLLinkElement | null;
    if (existing && existing.href === href) return;
    if (existing) existing.remove();
    const link = document.createElement("link");
    link.id = linkId;
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }, [headingFont, bodyFont, linkId]);
}

/**
 * Shows its children with an unsaved draft theme instead of the published
 * one: content, colours and fonts. Used only by the Craft Studio live
 * preview; it reads nothing from and writes nothing to the server.
 */
export function ThemeDraftProvider({ theme, children }: { theme: Theme; children: ReactNode }) {
  const cssText = useTokensCss(theme.tokens);
  useThemeFonts(theme.tokens, "craft-studio-preview-fonts");
  const value = useMemo<ThemeCtxValue>(
    () => ({ theme, isDraftPreview: false, publishedStatus: "ok", publishedAt: null }),
    [theme],
  );
  return (
    <ThemeCtx.Provider value={value}>
      <style dangerouslySetInnerHTML={{ __html: cssText }} />
      {children}
    </ThemeCtx.Provider>
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { isOwner } = useAuth();
  // Draft preview is gated on Craft Studio owner access, not general staff.
  const draftPreview = useIsDraftPreview() && isOwner;

  const { data, isError } = useQuery({
    ...publishedThemeQuery,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    // Gentle freshness check for already-open tabs (paused when hidden).
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const { data: adminData } = useQuery({
    queryKey: themeQueryKeys.draft,
    queryFn: () => adminGetTheme(),
    enabled: draftPreview,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const publishedStatus: PublishedStatus = data ? ((data as any).status ?? "ok") : isError ? "error" : "loading";
  useEffect(() => {
    if (publishedStatus === "error") {
      console.error("[ThemeProvider] Published theme failed to load — showing default theme as a safe fallback.");
    }
  }, [publishedStatus]);

  const theme = useMemo(() => {
    if (draftPreview && adminData) return mergeTheme((adminData as any).draft);
    if (data && publishedStatus === "ok") return mergeTheme(data.theme as any);
    return DEFAULT_THEME;
  }, [data, adminData, draftPreview, publishedStatus]);

  const cssText = useTokensCss(theme.tokens);
  useThemeFonts(theme.tokens, "craft-studio-fonts");

  return (
    <ThemeCtx.Provider value={{ theme, isDraftPreview: draftPreview, publishedStatus, publishedAt: (data as any)?.published_at ?? null }}>
      {/* Scoped CSS variables — only apply where .storefront-theme is set. */}
      <style dangerouslySetInnerHTML={{ __html: cssText }} />
      {children}
    </ThemeCtx.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeCtx);
}
