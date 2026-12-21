## Migrations (technical details)

All run from the main project and change the live database at once. Drafts cannot run them. S1 is additive only. S2 changes one existing policy. No existing column default is changed.

### S1: additive schema

```sql
-- Products: shop/project split, go-live date, size chart
ALTER TABLE public.products
  ADD COLUMN channel text NOT NULL DEFAULT 'project' CHECK (channel IN ('project','shop')),
  ADD COLUMN publish_at timestamptz,
  ADD COLUMN size_chart jsonb;
CREATE INDEX products_channel_idx ON public.products (channel, is_published, sort_order);

ALTER TABLE public.product_variants
  ADD COLUMN size text,
  ADD COLUMN color text,
  ADD COLUMN color_hex text CHECK (color_hex IS NULL OR color_hex ~ '^#[0-9A-Fa-f]{6}$');

-- Settings (one row)
CREATE TABLE public.shop_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton),
  shop_visible boolean NOT NULL DEFAULT false,
  pickup_enabled boolean NOT NULL DEFAULT true,
  pickup_label text NOT NULL DEFAULT 'Pick up in Angeles',
  ready_in_text text NOT NULL DEFAULT '',
  payment_qrs jsonb NOT NULL DEFAULT '[]'::jsonb,
  policies jsonb NOT NULL DEFAULT '{}'::jsonb,
  business jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.shop_delivery_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  days_text text,
  is_active boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Orders
CREATE SEQUENCE public.shop_order_reference_seq START 1;

CREATE TABLE public.shop_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'to_pay'
    CHECK (status IN ('to_pay','paid','ready_for_pickup','shipped','completed','cancelled')),
  customer_name text NOT NULL,
  email text NOT NULL,
  mobile text NOT NULL,
  fulfilment text NOT NULL CHECK (fulfilment IN ('pickup','delivery')),
  delivery_area_id uuid REFERENCES public.shop_delivery_areas(id) ON DELETE SET NULL,
  delivery_area_name text,
  address jsonb,
  currency text NOT NULL DEFAULT 'PHP',
  subtotal numeric(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  delivery_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  payment_method text,
  payment_reference text,
  payment_proof_path text,
  payment_submitted_at timestamptz,
  paid_at timestamptz,
  courier text,
  tracking_number text,
  privacy_consent_at timestamptz NOT NULL,
  internal_notes text,
  stock_released boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (fulfilment = 'pickup' OR (address IS NOT NULL AND delivery_area_name IS NOT NULL))
);
CREATE INDEX shop_orders_status_idx ON public.shop_orders (status, created_at DESC);
CREATE INDEX shop_orders_user_idx ON public.shop_orders (user_id);
CREATE INDEX shop_orders_email_idx ON public.shop_orders (lower(email));

CREATE TABLE public.shop_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.shop_orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  variant_label text,
  size text,
  color text,
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shop_order_items_order_idx ON public.shop_order_items (order_id);

CREATE TABLE public.shop_order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.shop_orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  note text,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_emailed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shop_order_events_order_idx ON public.shop_order_events (order_id, created_at);

-- Access: server only
ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_delivery_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_order_events ENABLE ROW LEVEL SECURITY;
-- no policies on any of the five

REVOKE ALL ON public.shop_settings, public.shop_delivery_areas, public.shop_orders,
  public.shop_order_items, public.shop_order_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.shop_settings, public.shop_delivery_areas, public.shop_orders,
  public.shop_order_items, public.shop_order_events TO service_role;
REVOKE ALL ON SEQUENCE public.shop_order_reference_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.shop_order_reference_seq TO service_role;

-- Reference SHOP-2026-0001 and updated_at
CREATE FUNCTION public.assign_shop_order_reference()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.reference IS NULL THEN
    NEW.reference := 'SHOP-' || to_char(now() AT TIME ZONE 'Asia/Manila', 'YYYY') || '-'
      || lpad(nextval('public.shop_order_reference_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_assign_shop_order_reference BEFORE INSERT ON public.shop_orders
  FOR EACH ROW EXECUTE FUNCTION public.assign_shop_order_reference();
CREATE TRIGGER trg_shop_orders_updated_at BEFORE UPDATE ON public.shop_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_shop_settings_updated_at BEFORE UPDATE ON public.shop_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_shop_delivery_areas_updated_at BEFORE UPDATE ON public.shop_delivery_areas
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Place an order in one transaction: prices, fee and stock come from the database
CREATE FUNCTION public.shop_place_order(p_order jsonb, p_items jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE
  v_settings public.shop_settings%ROWTYPE;
  v_area public.shop_delivery_areas%ROWTYPE;
  v_fulfilment text := p_order->>'fulfilment';
  v_fee numeric(12,2) := 0;
  v_subtotal numeric(12,2) := 0;
  v_order_id uuid;
  v_reference text;
  v_created timestamptz;
  v_item record;
  v_row record;
BEGIN
  SELECT * INTO v_settings FROM public.shop_settings WHERE singleton;
  IF NOT FOUND THEN RAISE EXCEPTION 'shop_settings_missing'; END IF;

  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_items) = 0 OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'invalid_items';
  END IF;

  IF v_fulfilment = 'pickup' THEN
    IF NOT v_settings.pickup_enabled THEN RAISE EXCEPTION 'pickup_unavailable'; END IF;
  ELSIF v_fulfilment = 'delivery' THEN
    SELECT * INTO v_area FROM public.shop_delivery_areas
      WHERE id = (p_order->>'delivery_area_id')::uuid AND is_active;
    IF NOT FOUND THEN RAISE EXCEPTION 'delivery_area_unavailable'; END IF;
    v_fee := v_area.fee;
  ELSE
    RAISE EXCEPTION 'invalid_fulfilment';
  END IF;

  INSERT INTO public.shop_orders
    (user_id, customer_name, email, mobile, fulfilment, delivery_area_id, delivery_area_name,
     address, delivery_fee, privacy_consent_at)
  VALUES
    (NULLIF(p_order->>'user_id','')::uuid, p_order->>'customer_name', p_order->>'email',
     p_order->>'mobile', v_fulfilment,
     CASE WHEN v_fulfilment = 'delivery' THEN v_area.id END,
     CASE WHEN v_fulfilment = 'delivery' THEN v_area.name END,
     CASE WHEN v_fulfilment = 'delivery' THEN p_order->'address' END,
     v_fee, now())
  RETURNING id, reference, created_at INTO v_order_id, v_reference, v_created;

  FOR v_item IN
    SELECT (i->>'variant_id')::uuid AS variant_id, sum((i->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_items) i GROUP BY 1 ORDER BY 1
  LOOP
    IF v_item.quantity < 1 OR v_item.quantity > 99 THEN RAISE EXCEPTION 'invalid_quantity'; END IF;

    SELECT v.id, v.product_id, v.label, v.size, v.color, v.price, v.stock, pr.name
      INTO v_row
      FROM public.product_variants v
      JOIN public.products pr ON pr.id = v.product_id
     WHERE v.id = v_item.variant_id
       AND pr.channel = 'shop' AND pr.is_published
       AND (pr.publish_at IS NULL OR pr.publish_at <= now())
       AND v.price > 0
     FOR UPDATE OF v;
    IF NOT FOUND THEN RAISE EXCEPTION 'item_unavailable:%', v_item.variant_id; END IF;
    IF v_row.stock < v_item.quantity THEN RAISE EXCEPTION 'insufficient_stock:%', v_item.variant_id; END IF;

    UPDATE public.product_variants SET stock = stock - v_item.quantity WHERE id = v_row.id;
    INSERT INTO public.shop_order_items
      (order_id, product_id, variant_id, product_name, variant_label, size, color,
       unit_price, quantity, line_total)
    VALUES
      (v_order_id, v_row.product_id, v_row.id, v_row.name, v_row.label, v_row.size, v_row.color,
       v_row.price, v_item.quantity, v_row.price * v_item.quantity);
    v_subtotal := v_subtotal + v_row.price * v_item.quantity;
  END LOOP;

  UPDATE public.shop_orders SET subtotal = v_subtotal, total = v_subtotal + v_fee WHERE id = v_order_id;
  INSERT INTO public.shop_order_events (order_id, status, note) VALUES (v_order_id, 'to_pay', 'Order placed');

  RETURN jsonb_build_object('id', v_order_id, 'reference', v_reference, 'created_at', v_created,
    'subtotal', v_subtotal, 'delivery_fee', v_fee, 'total', v_subtotal + v_fee);
END $$;

-- Cancel and give the stock back exactly once
CREATE FUNCTION public.shop_cancel_order(p_order_id uuid, p_note text, p_changed_by uuid)
RETURNS void LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE v_order public.shop_orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.shop_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF v_order.status NOT IN ('to_pay','paid','ready_for_pickup') THEN RAISE EXCEPTION 'order_closed'; END IF;
  IF NOT v_order.stock_released THEN
    UPDATE public.product_variants v SET stock = v.stock + i.quantity
      FROM (SELECT variant_id, sum(quantity)::integer AS quantity FROM public.shop_order_items
             WHERE order_id = p_order_id AND variant_id IS NOT NULL GROUP BY variant_id) i
     WHERE v.id = i.variant_id;
  END IF;
  UPDATE public.shop_orders SET status = 'cancelled', stock_released = true WHERE id = p_order_id;
  INSERT INTO public.shop_order_events (order_id, status, note, changed_by)
    VALUES (p_order_id, 'cancelled', p_note, p_changed_by);
END $$;

REVOKE ALL ON FUNCTION public.shop_place_order(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shop_cancel_order(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assign_shop_order_reference() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shop_place_order(jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.shop_cancel_order(uuid, text, uuid) TO service_role;

-- Starting rows: shop hidden, areas switched off with no fee until the owner enters one
INSERT INTO public.shop_settings (singleton) VALUES (true);
INSERT INTO public.shop_delivery_areas (name, sort_order) VALUES
  ('Pampanga', 1), ('Metro Manila and rest of Luzon', 2), ('Visayas', 3), ('Mindanao', 4);
```

Pickup is the `pickup_enabled` switch, not an area row. S1 adds columns to two existing tables (`products`, `product_variants`); existing rows get `channel = 'project'` and empty new fields, so nothing they show changes.

### S2: change to an existing policy (call-out)

```sql
ALTER POLICY "Public read published products" ON public.products
  USING ((is_published AND (publish_at IS NULL OR publish_at <= now()))
         OR private.is_staff(auth.uid()));
```

Every existing row has an empty `publish_at`, so today's visibility is identical. This is what stops a direct link showing a scheduled product early.

### S2b: optional, also changes an existing policy

```sql
ALTER POLICY "Public read variants" ON public.product_variants
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_variants.product_id));
```

Hides the prices and stock of draft and scheduled products from the public (today anyone can read them). Effect on current data: variants of the two unpublished QA products stop being publicly readable. Staff keep access through "Staff manage variants".

### S3: private bucket (storage tool, not SQL)

`shop-payment-proofs`: private, `image/jpeg`, `image/png`, `image/webp`, 8 MB. No storage policies: uploads use one-time signed upload links issued by the server; staff view through signed links.

### D1: launch product (data only, after build approval)

One `products` row (channel shop, unpublished, ₱700) and one `product_variants` row (2XL, ₱700, stock and colour from the owner). Exact insert shown for approval at that point.
