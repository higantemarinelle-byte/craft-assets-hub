-- Which product photo to show for each colour on the Craft Shop product page.
-- An object: { "<colour name as typed on the variants>": "<image reference, same format as an entry in products.images>" }
ALTER TABLE public.products
  ADD COLUMN color_images jsonb
    CONSTRAINT products_color_images_is_object
    CHECK (color_images IS NULL OR jsonb_typeof(color_images) = 'object');