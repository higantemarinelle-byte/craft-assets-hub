// Craft Studio live preview, shared by the Theme Builder and the Events site
// editor. It embeds the real public site in a same-origin frame
// (/studio-preview) and sends it the editor's current UNSAVED draft with
// postMessage. The frame's width follows the device buttons, so the site's
// real responsive layout shows. Nothing is ever saved from here.

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Monitor, PanelLeftOpen, Smartphone, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STUDIO_PREVIEW_CHANNEL, isTrustedStudioMessage, parseFrameMessage } from "@/lib/studio-preview/messages";
import { PREVIEW_PAGES, STUDIO_PREVIEW_PATH, isPreviewPageId, type PreviewPageId, type PreviewTarget } from "@/lib/studio-preview/pages";
import type { Theme } from "@/lib/theme";

type Device = "desktop" | "tablet" | "mobile";
/** Viewport widths the frame is given. Desktop is at least this wide. */
const DEVICE_WIDTH: Record<Device, number> = { desktop: 1280, tablet: 768, mobile: 390 };
const DRAFT_DEBOUNCE_MS = 300;

type Props = {
  /** The editor's current draft, saved or not. */
  theme: Theme;
  /** Page or spot the editor's current tab/panel points at, if any. */
  target: PreviewTarget | null;
  /** Changes whenever the editor context changes, so the target is applied again. */
  targetKey: string;
  expanded: boolean;
  onToggleExpanded: () => void;
  /** Breakpoint from which the editor and preview sit side by side. */
  splitFrom?: "md" | "lg";
};

export function StudioLivePreview({ theme, target, targetKey, expanded, onToggleExpanded, splitFrom = "md" }: Props) {
  const [device, setDevice] = useState<Device>("desktop");
  const [page, setPage] = useState<PreviewPageId>(target?.page ?? "home");
  // Counts "ready" signals, so a reloaded frame is sent the draft again.
  const [ready, setReady] = useState(0);
  const [pane, setPane] = useState({ width: 0, height: 0 });

  const frameRef = useRef<HTMLIFrameElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const pageRef = useRef(page);
  pageRef.current = page;

  const post = useCallback((message: Record<string, unknown>) => {
    frameRef.current?.contentWindow?.postMessage(
      { channel: STUDIO_PREVIEW_CHANNEL, ...message },
      window.location.origin,
    );
  }, []);

  // Messages from the frame: it is ready, or a link inside it changed page.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedStudioMessage(event, window.location.origin, frameRef.current?.contentWindow)) return;
      const message = parseFrameMessage(event.data);
      if (!message) return;
      if (message.type === "ready") setReady((n) => n + 1);
      else setPage(message.page);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // A frame that has just loaded gets the draft and the page straight away.
  useEffect(() => {
    if (ready === 0) return;
    post({ type: "draft", theme: themeRef.current });
    post({ type: "show", page: pageRef.current });
  }, [ready, post]);

  // After that, every edit reaches the frame shortly after the owner stops typing.
  useEffect(() => {
    if (ready === 0) return;
    const timer = window.setTimeout(() => post({ type: "draft", theme }), DRAFT_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [theme, ready, post]);

  // The editor moved to another tab or panel: follow it.
  const firstTarget = useRef(true);
  useEffect(() => {
    if (firstTarget.current) {
      firstTarget.current = false;
      return;
    }
    if (!target) return;
    if (target.page) setPage(target.page);
    post({ type: "show", ...(target.page ? { page: target.page } : {}), ...(target.scroll ? { scroll: target.scroll } : {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey]);

  const pickPage = (next: string) => {
    if (!isPreviewPageId(next)) return;
    setPage(next);
    post({ type: "show", page: next, scroll: "top" });
  };

  // Fit the frame to the pane: it keeps its device width and is scaled down.
  useEffect(() => {
    const el = paneRef.current;
    if (!el) return;
    const measure = () => setPane({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const frameWidth = device === "desktop" ? Math.max(DEVICE_WIDTH.desktop, pane.width) : DEVICE_WIDTH[device];
  const scale = pane.width > 0 ? Math.min(1, pane.width / frameWidth) : 1;
  const frameHeight = pane.height > 0 ? pane.height / scale : 0;

  const deviceButton = (id: Device, label: string, Icon: typeof Monitor) => (
    <Button type="button" size="sm" variant={device === id ? "default" : "outline"} onClick={() => setDevice(id)} aria-label={label} aria-pressed={device === id}>
      <Icon className="h-4 w-4" />
    </Button>
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col rounded-lg border-2 border-ink bg-muted/40 p-3">
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <label htmlFor="studio-preview-page" className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Live preview
          </label>
          <select
            id="studio-preview-page"
            value={page}
            onChange={(e) => pickPage(e.target.value)}
            className="h-9 min-w-0 rounded-md border-2 border-ink bg-background px-2 text-sm font-semibold"
          >
            {PREVIEW_PAGES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onToggleExpanded}
            className={`mr-2 hidden ${splitFrom === "lg" ? "lg:inline-flex" : "md:inline-flex"}`}
          >
            {expanded ? (
              <>
                <PanelLeftOpen className="mr-1 h-4 w-4" /> Show editor
              </>
            ) : (
              <>
                <Maximize2 className="mr-1 h-4 w-4" /> Expand preview
              </>
            )}
          </Button>
          {deviceButton("desktop", "Desktop", Monitor)}
          {deviceButton("tablet", "Tablet", Tablet)}
          {deviceButton("mobile", "Mobile", Smartphone)}
        </div>
      </div>

      <div ref={paneRef} className="min-h-0 flex-1 overflow-hidden">
        <div
          className="mx-auto overflow-hidden rounded-md border-2 border-ink bg-background"
          style={{ width: Math.round(frameWidth * scale), height: pane.height }}
        >
          <iframe
            ref={frameRef}
            src={STUDIO_PREVIEW_PATH}
            title="Live preview of the site with your unsaved changes"
            className="block border-0"
            style={{ width: frameWidth, height: frameHeight, transform: `scale(${scale})`, transformOrigin: "top left" }}
          />
        </div>
      </div>
      <p className="mt-2 shrink-0 text-xs text-muted-foreground">
        Shows your unsaved changes. Visitors see them only after you publish.
      </p>
    </div>
  );
}
