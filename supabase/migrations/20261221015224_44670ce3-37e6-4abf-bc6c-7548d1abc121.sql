CREATE TABLE public.staff_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  permission text NOT NULL CHECK (permission IN ('view_costing')),
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, permission)
);

CREATE TABLE public.cost_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  unit text NOT NULL,
  pack_price numeric(12,2) NOT NULL CHECK (pack_price >= 0),
  units_per_pack numeric(12,3) NOT NULL CHECK (units_per_pack > 0),
  supplier text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cost_labor_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity text NOT NULL UNIQUE,
  hourly_rate numeric(12,2) NOT NULL CHECK (hourly_rate >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cost_recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cost_recipe_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id uuid NOT NULL REFERENCES public.cost_recipes(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('material','labor','other')),
  material_id uuid REFERENCES public.cost_materials(id) ON DELETE RESTRICT,
  quantity numeric(12,3) CHECK (quantity > 0),
  labor_rate_id uuid REFERENCES public.cost_labor_rates(id) ON DELETE RESTRICT,
  minutes numeric(10,2) CHECK (minutes > 0),
  label text,
  amount numeric(12,2) CHECK (amount >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cost_recipe_lines_shape CHECK (
    (kind = 'material' AND material_id IS NOT NULL AND quantity IS NOT NULL
       AND labor_rate_id IS NULL AND minutes IS NULL AND amount IS NULL)
    OR (kind = 'labor' AND labor_rate_id IS NOT NULL AND minutes IS NOT NULL
       AND material_id IS NULL AND quantity IS NULL AND amount IS NULL)
    OR (kind = 'other' AND label IS NOT NULL AND amount IS NOT NULL
       AND material_id IS NULL AND quantity IS NULL
       AND labor_rate_id IS NULL AND minutes IS NULL)
  )
);
CREATE INDEX cost_recipe_lines_recipe_idx ON public.cost_recipe_lines (recipe_id, sort_order);
CREATE INDEX cost_recipe_lines_material_idx ON public.cost_recipe_lines (material_id);
CREATE INDEX cost_recipe_lines_labor_idx ON public.cost_recipe_lines (labor_rate_id);

CREATE TABLE public.product_costing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE CASCADE,
  blank_material_id uuid REFERENCES public.cost_materials(id) ON DELETE RESTRICT,
  packaging_material_id uuid REFERENCES public.cost_materials(id) ON DELETE RESTRICT,
  packaging_quantity numeric(12,3) NOT NULL DEFAULT 1 CHECK (packaging_quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- one product-wide row (variant_id null) and at most one row per variant
CREATE UNIQUE INDEX product_costing_product_uidx
  ON public.product_costing (product_id) WHERE variant_id IS NULL;
CREATE UNIQUE INDEX product_costing_variant_uidx
  ON public.product_costing (variant_id) WHERE variant_id IS NOT NULL;
CREATE INDEX product_costing_product_idx ON public.product_costing (product_id);
CREATE INDEX product_costing_blank_idx ON public.product_costing (blank_material_id);
CREATE INDEX product_costing_packaging_idx ON public.product_costing (packaging_material_id);

CREATE TABLE public.product_costing_recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_costing_id uuid NOT NULL REFERENCES public.product_costing(id) ON DELETE CASCADE,
  recipe_id uuid NOT NULL REFERENCES public.cost_recipes(id) ON DELETE RESTRICT,
  quantity numeric(12,3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_costing_id, recipe_id)
);
CREATE INDEX product_costing_recipes_recipe_idx ON public.product_costing_recipes (recipe_id);

CREATE TABLE public.cost_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton),
  target_margin_pct numeric(5,2) NOT NULL CHECK (target_margin_pct >= 0 AND target_margin_pct < 100),
  min_margin_pct numeric(5,2) NOT NULL CHECK (min_margin_pct >= 0 AND min_margin_pct <= target_margin_pct),
  fee_pct numeric(5,2) NOT NULL DEFAULT 0 CHECK (fee_pct >= 0 AND fee_pct < 100),
  fixed_fee_per_order numeric(12,2) NOT NULL DEFAULT 0 CHECK (fixed_fee_per_order >= 0),
  monthly_overhead numeric(12,2) NOT NULL DEFAULT 0 CHECK (monthly_overhead >= 0),
  expected_units_per_month numeric(12,2) NOT NULL DEFAULT 1 CHECK (expected_units_per_month > 0),
  waste_pct numeric(5,2) NOT NULL DEFAULT 0 CHECK (waste_pct >= 0 AND waste_pct <= 100),
  vat_registered boolean NOT NULL DEFAULT false,
  vat_rate_pct numeric(5,2) NOT NULL DEFAULT 12 CHECK (vat_rate_pct >= 0 AND vat_rate_pct < 100),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_cost_materials_updated BEFORE UPDATE ON public.cost_materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_cost_labor_rates_updated BEFORE UPDATE ON public.cost_labor_rates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_cost_recipes_updated BEFORE UPDATE ON public.cost_recipes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_product_costing_updated BEFORE UPDATE ON public.product_costing
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_cost_settings_updated BEFORE UPDATE ON public.cost_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS on with no policies; only server code using the service role reads or writes
ALTER TABLE public.staff_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_labor_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_recipe_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_costing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_costing_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cost_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.staff_permissions, public.cost_materials, public.cost_labor_rates,
  public.cost_recipes, public.cost_recipe_lines, public.product_costing,
  public.product_costing_recipes, public.cost_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.staff_permissions, public.cost_materials, public.cost_labor_rates,
  public.cost_recipes, public.cost_recipe_lines, public.product_costing,
  public.product_costing_recipes, public.cost_settings TO service_role;