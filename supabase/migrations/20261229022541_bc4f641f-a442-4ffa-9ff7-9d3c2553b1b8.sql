-- 1) Size chart picture for shop products. Holds the same image reference
--    format the product Images editor stores (Media Library asset ref).
ALTER TABLE public.products ADD COLUMN size_chart_image text;

-- 2) Free delivery over a minimum order (owner edits it in Shop Settings)
ALTER TABLE public.shop_settings
  ADD COLUMN free_delivery_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN free_delivery_min numeric(12,2)
    CONSTRAINT shop_settings_free_delivery_min_check CHECK (free_delivery_min IS NULL OR free_delivery_min > 0),
  ADD COLUMN free_delivery_title text NOT NULL DEFAULT '',
  ADD COLUMN free_delivery_note text NOT NULL DEFAULT '',
  ADD CONSTRAINT shop_settings_free_delivery_needs_min
    CHECK (NOT free_delivery_enabled OR free_delivery_min IS NOT NULL);

-- 3) Checkout applies free delivery in the database: same function as before,
--    only the fee is set to 0 after the subtotal is known.
CREATE OR REPLACE FUNCTION public.shop_place_order(p_order jsonb, p_items jsonb)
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

  -- Free delivery: on, a minimum set, delivery chosen, and items reach the minimum
  IF v_fulfilment = 'delivery' AND v_settings.free_delivery_enabled
     AND v_settings.free_delivery_min IS NOT NULL
     AND v_subtotal >= v_settings.free_delivery_min THEN
    v_fee := 0;
  END IF;

  UPDATE public.shop_orders
     SET subtotal = v_subtotal, delivery_fee = v_fee, total = v_subtotal + v_fee
   WHERE id = v_order_id;
  INSERT INTO public.shop_order_events (order_id, status, note) VALUES (v_order_id, 'to_pay', 'Order placed');

  RETURN jsonb_build_object('id', v_order_id, 'reference', v_reference, 'created_at', v_created,
    'subtotal', v_subtotal, 'delivery_fee', v_fee, 'total', v_subtotal + v_fee);
END $$;

REVOKE ALL ON FUNCTION public.shop_place_order(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shop_place_order(jsonb, jsonb) TO service_role;