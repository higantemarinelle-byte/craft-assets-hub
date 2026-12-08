## Technical details

### Theme
- `src/lib/theme.ts`: `EventsContent` type, `events` on `Theme`, `DEFAULT_EVENTS` (mockup copy, package data, form options, Tote and Pouch sizes), `mergeEvents()` called from `mergeTheme`. Text fields merge one by one with the defaults; a list (packages, FAQ, items, gallery) is used as saved when present, otherwise the default list.
- `src/lib/storefront/tokens.validation.ts`: `eventsSchema` in `validateThemeDraft`, run only when `events` is present. Limits: short text 120, body text 600, 12 packages per service with 12 inclusions each, 30 FAQs, 12 print cards, 20 event types, 20 items with 20 sizes each, 10 print options, 60 gallery photos, 3 collage photos; asset IDs must be uuids.
- `src/lib/storefront/asset-usage.ts`: gallery and collage asset IDs are reported so the asset library shows them as in use.
- `src/lib/storefront/events.ts`: `useEventsContent()` reads the published theme's `events` (already merged with defaults) and resolves photos: asset library ID first, bundled photo otherwise.
- No server function writes `theme_settings` or `theme_versions` except the existing owner-triggered save, publish and revert.

### New files
- `src/assets/events/*.asset.json`: 10 photos in three widths (resized originals only) plus a 1200x630 crop of photo 01 for link previews.
- `src/components/site/events/`: `HeroCollage.tsx` (soft brand shapes behind the photos, clear of the text), `EventPhoto.tsx` (srcset, sizes, lazy below the fold), `ServiceCards.tsx`, `Steps.tsx`, `PackageCard.tsx`, `FaqList.tsx`, `CtaBand.tsx`, `QuoteForm.tsx`, `ItemPicker.tsx`, `ChipGroup.tsx`.
- Routes: `pick-and-press.tsx`, `photo-booth.tsx`, `packages.tsx`, `quote.index.tsx`, `quote.thanks.tsx` (noindex), `print-services.tsx`, `gallery.tsx`, `privacy.tsx`.
- `src/lib/event-quotes/`: `event-quotes.schema.ts`, `event-quotes.server.ts` (service client, staff check, insert/list/update, marked no-op `notifyOwnerOfEventQuote()`), `event-quotes.functions.ts`, `event-quotes.schema.test.ts`.
- `src/lib/theme.events.test.ts`: missing `events` gives defaults; partial `events` keeps saved fields and fills the rest; over-limit lists are rejected.
- Admin: `portal-admin/event-quotes.index.tsx`, `event-quotes.$id.tsx`; Studio: `portal-admin/craft-studio.events.tsx` and `src/components/admin/craft-studio/events/` (one editor per tab, reusing `useThemeDraft`, `BuilderHeader`, `MediaPicker`).

### Changed files
`Header.tsx`, `__root.tsx` (default title, description, share image, CTA band), `index.tsx` (new homepage), `about.tsx` (title and description only), `fonts.ts` (Lato 400/700/900), `craft-studio.ts` (Events site link), `NavigationBuilder.tsx` and `ContentEditors.tsx` (notices), `portal-admin/route.tsx` (sidebar), `sitemap[.]xml.ts`, `AGENTS.md`.

### Styling
Token classes only (ink, magenta, cyan, yellow, cream) with opacity for the soft shapes and gradient; rounded cards and ink bands as in the mockup.

### Final migration (run from the main project after the owner approves; not attempted here)
```sql
CREATE SEQUENCE public.event_quote_reference_seq START 1;

CREATE TABLE public.event_quote_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new','contacted','quoted','booked','declined')),
  name text NOT NULL,
  event_type text NOT NULL,
  event_date date NOT NULL,
  start_time text NOT NULL,
  venue text NOT NULL,
  city text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  service text,
  package text,
  theme text,
  expected_guests integer,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,  -- [{item, sizes[], qty, detail}]
  prints text[] NOT NULL DEFAULT '{}',
  notes text,
  internal_notes text,
  source_page text
);

GRANT ALL ON public.event_quote_requests TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.event_quote_reference_seq TO service_role;

ALTER TABLE public.event_quote_requests ENABLE ROW LEVEL SECURITY;
-- no policies: only server functions using the service role can read or write

CREATE FUNCTION public.assign_event_quote_reference()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.reference IS NULL THEN
    NEW.reference := 'EQ-' || to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY') || '-'
      || lpad(nextval('public.event_quote_reference_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER trg_assign_event_quote_reference
  BEFORE INSERT ON public.event_quote_requests
  FOR EACH ROW EXECUTE FUNCTION public.assign_event_quote_reference();

CREATE INDEX event_quote_requests_status_idx
  ON public.event_quote_requests (status, created_at DESC);
```
The number keeps counting across years rather than restarting each January.
