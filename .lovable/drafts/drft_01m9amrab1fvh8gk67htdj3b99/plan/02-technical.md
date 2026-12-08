## Technical details

### New files
- `src/content/site.ts`: nav links, CTA label, contact links, service-area line, homepage sections, services, packages, add-ons, FAQs, print services, gallery captions and alt text, event types, service/package options for the form.
- `src/assets/events/*.asset.json`: pointers for the 10 photos, each in three widths (about 640, 1200, 2000) made by resizing the originals only, plus one 1200x630 crop of photo 01 for link previews. No binary files in the repository.
- `src/components/site/EventPhoto.tsx` (srcset, sizes, width/height, lazy loading below the fold, eager for the hero), `QuoteCta.tsx`, `PackageCard.tsx`, `FooterCtaBand.tsx`.
- Routes: `pick-and-press.tsx`, `photo-booth.tsx`, `packages.tsx`, `quote.index.tsx`, `quote.thanks.tsx`, `print-services.tsx`, `gallery.tsx`, `privacy.tsx`, each with its own title, description, canonical and og:url.
- `src/lib/event-quotes/event-quotes.schema.ts` (shared zod schema), `event-quotes.server.ts` (service client, staff check, insert/list/update, and `notifyOwnerOfEventQuote()` as a clearly marked no-op for the future email), `event-quotes.functions.ts` (public `submitEventQuote`, staff-only `adminListEventQuotes`, `adminGetEventQuote`, `adminUpdateEventQuote`).
- `src/routes/_authenticated/portal-admin/event-quotes.index.tsx` and `event-quotes.$id.tsx`.
- `src/lib/event-quotes/event-quotes.schema.test.ts`: required fields, phone formats, past date rejected, honeypot, length caps, unknown service/package rejected.

### Changed files
- `src/components/site/Header.tsx`: links and CTA from `src/content/site.ts` instead of Studio navigation; Studio logo, brand name and sticky setting still used.
- `src/routes/__root.tsx`: site-wide default title/description for events; CTA band above the footer; the existing default share image is replaced by the photo 01 crop.
- `src/routes/index.tsx`: new homepage from the content file. The Studio section renderer is removed from this page only.
- `src/lib/storefront/fonts.ts`: Lato added with weights 400, 700, 900 (Lato has no 500 or 600).
- `NavigationBuilder.tsx` and the Hero/Home panels in `ContentEditors.tsx`: a short notice that the events site's navigation and homepage content are currently set in code. Editors keep working and saving.
- `portal-admin/route.tsx`: sidebar entry.
- `src/routes/sitemap[.]xml.ts`: seven new public pages added (not /quote/thanks); no lastmod.
- `AGENTS.md`: one rule each for the content file and the event-quote save path.

### Migration (one additive table; nothing existing is altered)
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
  notes text,
  internal_notes text,
  source_page text
);

GRANT ALL ON public.event_quote_requests TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.event_quote_reference_seq TO service_role;

ALTER TABLE public.event_quote_requests ENABLE ROW LEVEL SECURITY;
-- no policies: only the service role (server functions) can read or write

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
The table brings one sequence, one function, one trigger and one index with it. The number keeps counting across years (EQ-2027-0058 follows EQ-2026-0057) rather than restarting.

### Build order
1. Content file, photos, header, CTA band, all public pages, Lato, sitemap, Studio notices.
2. Form, schema, test, server functions, admin pages, written against the table above.
3. Checks in a signed-out browser at desktop and phone widths: every nav link, both hero buttons, package buttons pre-filling the form, validation messages, honeypot. No real request is submitted; you run that test.
