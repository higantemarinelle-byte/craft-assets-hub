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
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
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