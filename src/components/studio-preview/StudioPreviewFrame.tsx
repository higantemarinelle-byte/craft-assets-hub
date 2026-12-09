// The page shown inside the Craft Studio live preview frame. It draws the
// real public site (same frame, same page bodies) from the UNSAVED draft the
// editor sends with postMessage. It never saves, never submits a form and
// never navigates away: links switch the previewed page in place.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { StorefrontShell, hidesCtaBand } from "@/components/site/StorefrontShell";
import { StorefrontThemeScope } from "@/components/site/StorefrontThemeScope";
import { About } from "@/components/site/pages/About";
import { Gallery } from "@/components/site/pages/Gallery";
import { Home } from "@/components/site/pages/Home";
import { Packages } from "@/components/site/pages/Packages";
import { PhotoBooth } from "@/components/site/pages/PhotoBooth";
import { PickAndPress } from "@/components/site/pages/PickAndPress";
import { PrintServices } from "@/components/site/pages/PrintServices";
import { QuotePage } from "@/components/site/pages/QuotePage";
import { StudioPreviewContext } from "@/lib/studio-preview/context";
import { STUDIO_PREVIEW_CHANNEL, isTrustedStudioMessage, parseEditorMessage } from "@/lib/studio-preview/messages";
import { previewPagePath, resolvePreviewLink, type PreviewPageId } from "@/lib/studio-preview/pages";
import { ThemeDraftProvider } from "@/lib/theme-context";
import { mergeTheme, type Theme } from "@/lib/theme";

type View = {
  page: PreviewPageId;
  service: string | null;
  package: string | null;
  hash: string | null;
  scroll: "top" | "footer" | null;
  /** Bumped on every move so the scroll runs even when the page is the same. */
  move: number;
};

const FIRST_VIEW: View = { page: "home", service: null, package: null, hash: null, scroll: null, move: 0 };

function PreviewPage({ view }: { view: View }) {
  switch (view.page) {
    case "home":
      return <Home />;
    case "pick-press":
      return <PickAndPress />;
    case "photo-booth":
      return <PhotoBooth />;
    case "packages":
      return <Packages />;
    case "print-services":
      return <PrintServices />;
    case "gallery":
      return <Gallery />;
    case "about":
      return <About />;
    case "quote":
      return (
        <QuotePage
          search={{
            ...(view.service ? { service: view.service } : {}),
            ...(view.package ? { package: view.package } : {}),
          }}
        />
      );
  }
}

export function StudioPreviewFrame() {
  const [theme, setTheme] = useState<Theme | null>(null);
  const [view, setView] = useState<View>(FIRST_VIEW);
  // Only ever driven by the Craft Studio editor that embeds it.
  const embedded = typeof window !== "undefined" && window.parent !== window;

  // Drafts and page changes from the editor.
  useEffect(() => {
    if (!embedded) return;
    const editor = window.parent;
    const origin = window.location.origin;
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedStudioMessage(event, origin, editor)) return;
      const message = parseEditorMessage(event.data);
      if (!message) return;
      if (message.type === "draft") {
        try {
          setTheme(mergeTheme(message.theme));
        } catch {
          // A draft that cannot be merged is ignored; the last good one stays.
        }
        return;
      }
      setView((v) => ({
        page: message.page ?? v.page,
        service: null,
        package: null,
        hash: null,
        scroll: message.scroll ?? (message.page && message.page !== v.page ? "top" : null),
        move: v.move + 1,
      }));
    };
    window.addEventListener("message", onMessage);
    editor.postMessage({ channel: STUDIO_PREVIEW_CHANNEL, type: "ready" }, origin);
    return () => window.removeEventListener("message", onMessage);
  }, [embedded]);

  // Links stay inside the preview; forms never send.
  useEffect(() => {
    if (!embedded) return;
    const editor = window.parent;
    const origin = window.location.origin;
    const linkOf = (event: Event) =>
      event.target instanceof Element ? event.target.closest("a[href]") : null;

    const onClick = (event: MouseEvent) => {
      const anchor = linkOf(event);
      if (!anchor) return;
      // Stops the browser and the router; the link's own onClick still runs.
      event.preventDefault();
      const link = resolvePreviewLink(anchor.getAttribute("href") ?? "", origin);
      if (!link) {
        toast("That link is switched off in the preview.");
        return;
      }
      setView((v) => ({
        page: link.page ?? v.page,
        service: link.service,
        package: link.package,
        hash: link.hash,
        scroll: link.hash ? null : "top",
        move: v.move + 1,
      }));
      if (link.page) editor.postMessage({ channel: STUDIO_PREVIEW_CHANNEL, type: "page", page: link.page }, origin);
    };
    // Middle-click and "open in new tab" would open the live site.
    const blockLink = (event: Event) => {
      if (linkOf(event)) event.preventDefault();
    };
    const onSubmit = (event: Event) => {
      event.preventDefault();
      const form = event.target instanceof Element ? event.target : null;
      // Only forms that know they are in the preview get to run their handler.
      if (!form?.hasAttribute("data-studio-preview-form")) event.stopPropagation();
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", blockLink, true);
    document.addEventListener("contextmenu", blockLink, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", blockLink, true);
      document.removeEventListener("contextmenu", blockLink, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, [embedded]);

  // Scroll after the page for this move has been drawn.
  const hasTheme = theme !== null;
  useEffect(() => {
    if (!hasTheme) return;
    const id = window.requestAnimationFrame(() => {
      if (view.hash) document.getElementById(view.hash)?.scrollIntoView();
      else if (view.scroll === "footer") document.querySelector("footer")?.scrollIntoView();
      else if (view.scroll === "top") window.scrollTo(0, 0);
    });
    return () => window.cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.move, hasTheme]);

  if (!embedded) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center text-sm">
        <p>This preview opens inside Craft Studio. Open Craft Studio in the admin to use it.</p>
      </div>
    );
  }
  if (!theme) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-sm text-muted-foreground" role="status">
        Loading preview…
      </div>
    );
  }

  const path = previewPagePath(view.page);
  return (
    <StudioPreviewContext.Provider value={{ active: true, path }}>
      <ThemeDraftProvider theme={theme}>
        <StorefrontThemeScope>
          <StorefrontShell hideCtaBand={hidesCtaBand(path)}>
            <PreviewPage view={view} />
          </StorefrontShell>
        </StorefrontThemeScope>
      </ThemeDraftProvider>
    </StudioPreviewContext.Provider>
  );
}
