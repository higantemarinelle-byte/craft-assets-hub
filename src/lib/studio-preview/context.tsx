// Tells public components they are being shown inside the Craft Studio live
// preview. Outside the preview `active` is false and nothing changes.

import { createContext, useContext } from "react";

export type StudioPreviewState = {
  active: boolean;
  /** The public path of the page being previewed, e.g. "/packages". */
  path: string;
};

const NOT_IN_PREVIEW: StudioPreviewState = { active: false, path: "" };

export const StudioPreviewContext = createContext<StudioPreviewState>(NOT_IN_PREVIEW);

export function useStudioPreview(): StudioPreviewState {
  return useContext(StudioPreviewContext);
}

/** The note shown beside any form inside the preview. */
export const PREVIEW_FORM_NOTE = "Preview only. This form doesn't send from here.";
