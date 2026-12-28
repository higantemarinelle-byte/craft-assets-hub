ALTER TABLE public.cost_materials
  ADD COLUMN buy_url text NULL
  CONSTRAINT cost_materials_buy_url_check CHECK (buy_url IS NULL OR (buy_url ~* '^https?://' AND char_length(buy_url) <= 2000));