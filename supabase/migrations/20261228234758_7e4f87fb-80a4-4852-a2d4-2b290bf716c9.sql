ALTER TABLE public.cost_materials
  ADD COLUMN vendor_price numeric NULL CONSTRAINT cost_materials_vendor_price_check CHECK (vendor_price IS NULL OR vendor_price >= 0),
  ADD COLUMN delivery_fee numeric NULL CONSTRAINT cost_materials_delivery_fee_check CHECK (delivery_fee IS NULL OR delivery_fee >= 0),
  ADD COLUMN packs_per_delivery numeric NULL CONSTRAINT cost_materials_packs_per_delivery_check CHECK (packs_per_delivery IS NULL OR packs_per_delivery > 0);