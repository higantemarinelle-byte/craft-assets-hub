// Read path for the events site: the published theme's `events` slice,
// already merged with the code defaults by mergeTheme.

import { useTheme } from "@/lib/theme-context";
import type { EventsContent } from "@/lib/storefront/events-content";

export function useEventsContent(): EventsContent {
  return useTheme().theme.events;
}
