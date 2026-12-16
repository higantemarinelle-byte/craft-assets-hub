CREATE TABLE public.booth_shares (
  code text PRIMARY KEY CHECK (code ~ '^[a-z0-9]{6,20}$'),
  kind text NOT NULL CHECK (kind IN ('photo','boomerang','test')),
  file_path text NOT NULL,
  content_type text NOT NULL,
  bytes integer NOT NULL,
  event_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days')
);

GRANT ALL ON public.booth_shares TO service_role;
ALTER TABLE public.booth_shares ENABLE ROW LEVEL SECURITY;
-- no policies: only server code using the admin client reads or writes

CREATE INDEX booth_shares_expires_at_idx ON public.booth_shares (expires_at);

CREATE TABLE public.booth_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  created_at timestamptz DEFAULT now(),
  revoked_at timestamptz NULL
);

GRANT ALL ON public.booth_keys TO service_role;
ALTER TABLE public.booth_keys ENABLE ROW LEVEL SECURITY;
-- no policies: only server code using the admin client reads or writes

INSERT INTO public.booth_keys (label, key_hash)
VALUES ('Booth PC 1', '6859b93adfcb499e30c2cd236d1fedc8d4fd0b8a3a8d85d094d95795e0c86842');