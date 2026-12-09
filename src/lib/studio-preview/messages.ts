// Messages between a Craft Studio editor and its live preview frame. Both
// sides accept a message only from the exact window they expect, on this
// site's own origin, and only in the shapes below.

import { isPreviewPageId, type PreviewPageId } from "./pages";

export const STUDIO_PREVIEW_CHANNEL = "craft-studio-preview";

export type MessageLike = { origin: string; source: unknown; data: unknown };

/**
 * True only when the message came from `expectedSource` (the parent window
 * for the preview frame, the frame's window for the editor) on our own
 * origin and carries the preview channel tag.
 */
export function isTrustedStudioMessage(event: MessageLike, ownOrigin: string, expectedSource: unknown): boolean {
  if (!ownOrigin || ownOrigin === "null" || !expectedSource) return false;
  if (event.origin !== ownOrigin) return false;
  if (event.source !== expectedSource) return false;
  const data = event.data;
  return typeof data === "object" && data !== null && (data as Record<string, unknown>)["channel"] === STUDIO_PREVIEW_CHANNEL;
}

export type EditorMessage =
  | { type: "draft"; theme: unknown }
  | { type: "show"; page: PreviewPageId | null; scroll: "top" | "footer" | null };

export type FrameMessage = { type: "ready" } | { type: "page"; page: PreviewPageId };

export function parseEditorMessage(data: unknown): EditorMessage | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d["type"] === "draft") {
    const theme = d["theme"];
    return typeof theme === "object" && theme !== null ? { type: "draft", theme } : null;
  }
  if (d["type"] === "show") {
    const page = d["page"];
    const scroll = d["scroll"];
    if (page != null && !isPreviewPageId(page)) return null;
    return {
      type: "show",
      page: isPreviewPageId(page) ? page : null,
      scroll: scroll === "top" || scroll === "footer" ? scroll : null,
    };
  }
  return null;
}

export function parseFrameMessage(data: unknown): FrameMessage | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d["type"] === "ready") return { type: "ready" };
  if (d["type"] === "page" && isPreviewPageId(d["page"])) return { type: "page", page: d["page"] };
  return null;
}
