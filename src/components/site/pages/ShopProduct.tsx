// Craft Shop product page: photos, colour and size (in-stock choices only),
// quantity and add to cart.

import { Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Minus, Plus, Ruler } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Band, Wrap, btnGhost, btnPrimary, h3Class } from "@/components/site/events/ui";
import { FreeDeliveryBanner, ShopComingSoon, ShopImage, ShopProductNotFound, StaffPreviewNote, stageClass } from "@/components/shop/ShopParts";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useShopCart } from "@/lib/shop/shop-cart";
import { shopProductQuery, useShopViewer } from "@/lib/shop/shop.queries";
import {
  buyableVariants,
  clampQty,
  colorImageFor,
  colorsOf,
  peso,
  priceSummary,
  variantChoiceLabel,
  type FreeDelivery,
  type ShopProductDetail,
  type SizeChartRow,
} from "@/lib/shop/shop-rules";

const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan";
const option = (on: boolean) =>
  `min-h-11 min-w-11 rounded-xl border-2 px-4 text-[15px] font-bold transition ${focus} ${
    on ? "border-ink bg-ink text-cream" : "border-ink/15 bg-card text-ink hover:border-ink"
  }`;
const labelClass = "mb-2 text-sm font-black tracking-wide text-ink/70 uppercase";

function Gallery({ images, name, index, onIndexChange }: { images: string[]; name: string; index: number; onIndexChange: (index: number) => void }) {
  const currentIndex = index >= 0 && index < images.length ? index : 0;
  const current = images[currentIndex] ?? null;
  return (
    <div>
      <div className={stageClass}>
        <ShopImage src={current} alt={name} priority />
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-2.5">
          {images.map((src, i) => (
            <li key={`${src}-${i}`}>
              <button
                type="button"
                aria-label={`Photo ${i + 1} of ${images.length}`}
                aria-pressed={i === currentIndex}
                onClick={() => onIndexChange(i)}
                className={`block size-[68px] overflow-hidden rounded-xl border-2 bg-ink/[0.06] ${focus} ${
                  i === currentIndex ? "border-ink" : "border-transparent hover:border-ink/30"
                }`}
              >
                <ShopImage src={src} alt="" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SizeChart({ rows, image, productName }: { rows: SizeChartRow[] | null; image: string | null; productName: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={`inline-flex items-center gap-1.5 text-[15px] font-bold text-magenta hover:underline ${focus}`}>
          <Ruler className="size-4" aria-hidden="true" /> Size chart
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" {...(rows ? {} : { "aria-describedby": undefined })}>
        <DialogHeader>
          <DialogTitle>Size chart</DialogTitle>
          {rows && <DialogDescription>Measured flat, in inches: chest across, length from shoulder to hem.</DialogDescription>}
        </DialogHeader>
        {image && <ShopImage src={image} alt={`Size chart for ${productName}`} className="h-auto w-full object-contain" />}
        {rows && (
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr className="border-b border-ink/15">
              <th scope="col" className="py-2 font-black">Size</th>
              <th scope="col" className="py-2 font-black">Chest</th>
              <th scope="col" className="py-2 font-black">Length</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.size} className="border-b border-ink/10 last:border-0">
                <th scope="row" className="py-2 font-bold">{r.size}</th>
                <td className="py-2">{r.chest || "—"}</td>
                <td className="py-2">{r.length || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ShopProductView({
  product,
  readyInText,
  staffPreview,
  freeDelivery = null,
  preview = false,
}: {
  product: ShopProductDetail;
  readyInText: string;
  staffPreview: boolean;
  /** Null unless free delivery over a minimum order is offered right now. */
  freeDelivery?: FreeDelivery | null;
  /** Admin preview of a product that may not be live: nothing can be added to the cart. */
  preview?: boolean;
}) {
  const cart = useShopCart();
  const buyable = useMemo(() => buyableVariants(product.variants), [product.variants]);
  const colors = useMemo(() => colorsOf(buyable), [buyable]);
  const [color, setColor] = useState<string | null>(colors[0]?.name ?? null);
  const [imageIndex, setImageIndex] = useState(() => {
    const photo = colorImageFor(product.colorImages, colors[0]?.name ?? "");
    const index = photo ? product.images.indexOf(photo) : -1;
    return index >= 0 ? index : 0;
  });
  const choices = colors.length ? buyable.filter((v) => v.color === color) : buyable;
  const [variantId, setVariantId] = useState<string | null>(choices.length === 1 ? (choices[0]?.id ?? null) : null);
  const selected = choices.find((v) => v.id === variantId) ?? (choices.length === 1 ? choices[0] : undefined);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const soldOut = buyable.length === 0;
  const summary = priceSummary(product.variants);
  const quantity = selected ? clampQty(qty, selected.maxQty) : 1;

  const pickColor = (name: string) => {
    setColor(name);
    const photo = colorImageFor(product.colorImages, name);
    const photoIndex = photo ? product.images.indexOf(photo) : -1;
    if (photoIndex >= 0) setImageIndex(photoIndex);
    const next = buyable.filter((v) => v.color === name);
    // Keep the same size when the new colour has it.
    const same = selected ? next.find((v) => variantChoiceLabel(v) === variantChoiceLabel(selected)) : undefined;
    setVariantId(same?.id ?? (next.length === 1 ? (next[0]?.id ?? null) : null));
    setAdded(false);
  };

  const add = () => {
    if (!selected || preview) return;
    cart.add({
      variantId: selected.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      variantLabel: [selected.color, selected.size].filter(Boolean).join(" / ") || selected.label,
      unitPrice: selected.price,
      image: colorImageFor(product.colorImages, selected.color ?? "") ?? product.images[0] ?? null,
      quantity,
    });
    setAdded(true);
    toast.success("Added to your cart");
  };

  return (
    <Band>
      <Wrap>
        {staffPreview && <StaffPreviewNote />}
        <nav aria-label="Breadcrumb" className="mb-5 text-[15px] font-bold text-ink/60">
          <Link to="/shop" className={`hover:text-magenta ${focus}`}>Craft Shop</Link>
          <span aria-hidden="true"> / </span>
          <span className="text-ink">{product.name}</span>
        </nav>

        <div className="grid gap-[clamp(24px,4vw,56px)] md:grid-cols-2">
          <Gallery images={product.images} name={product.name} index={imageIndex} onIndexChange={setImageIndex} />

          <div className="min-w-0">
            {product.category && <p className="text-sm font-black tracking-wide text-magenta uppercase">{product.category}</p>}
            <h1 className="text-display mt-1 text-[clamp(28px,3.6vw,40px)] leading-[1.1] font-black text-balance text-ink">
              {product.name}
            </h1>
            <p className="mt-3 text-[26px] font-black text-ink" aria-live="polite">
              {selected ? peso(selected.price) : summary ? `${summary.hasPriceRange ? "From " : ""}${peso(summary.fromPrice)}` : ""}
            </p>
            {freeDelivery && <FreeDeliveryBanner freeDelivery={freeDelivery} className="mt-4" />}

            {soldOut ? (
              <p className="mt-6 rounded-xl bg-ink/[0.06] px-4 py-3 text-[17px] font-bold text-ink">
                Sold out for now. Please check back soon.
              </p>
            ) : (
              <div className="mt-6 flex flex-col gap-6">
                {colors.length > 0 && (
                  <div>
                    <p className={labelClass} id="shop-colour">Colour{color ? `: ${color}` : ""}</p>
                    <div className="flex flex-wrap gap-2.5" role="group" aria-labelledby="shop-colour">
                      {colors.map((c) => (
                        <button
                          key={c.name}
                          type="button"
                          aria-label={c.name}
                          aria-pressed={c.name === color}
                          title={c.name}
                          onClick={() => pickColor(c.name)}
                          className={`grid size-11 place-items-center rounded-full border-2 ${focus} ${
                            c.name === color ? "border-ink" : "border-transparent hover:border-ink/30"
                          }`}
                        >
                          <span
                            className="size-8 rounded-full border border-ink/25 bg-card"
                            style={c.hex ? { backgroundColor: c.hex } : undefined}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className={`${labelClass} mb-0`} id="shop-size">Size</p>
                    {(product.sizeChart || product.sizeChartImage) && (
                      <SizeChart rows={product.sizeChart} image={product.sizeChartImage} productName={product.name} />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2.5" role="group" aria-labelledby="shop-size">
                    {choices.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={v.id === selected?.id}
                        className={option(v.id === selected?.id)}
                        onClick={() => {
                          setVariantId(v.id);
                          setAdded(false);
                        }}
                      >
                        {variantChoiceLabel(v)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className={labelClass} id="shop-qty">Quantity</p>
                  <div className="inline-flex items-center rounded-full border-2 border-ink/15" role="group" aria-labelledby="shop-qty">
                    <button
                      type="button"
                      aria-label="One less"
                      disabled={quantity <= 1}
                      onClick={() => setQty(quantity - 1)}
                      className={`grid size-11 place-items-center rounded-full text-ink disabled:opacity-30 ${focus}`}
                    >
                      <Minus className="size-4" aria-hidden="true" />
                    </button>
                    <span className="min-w-10 text-center text-lg font-black" aria-live="polite">{quantity}</span>
                    <button
                      type="button"
                      aria-label="One more"
                      disabled={!selected || quantity >= selected.maxQty}
                      onClick={() => setQty(quantity + 1)}
                      className={`grid size-11 place-items-center rounded-full text-ink disabled:opacity-30 ${focus}`}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    disabled={!selected || preview}
                    onClick={add}
                    className={`${btnPrimary} w-full disabled:cursor-not-allowed disabled:border-ink/20 disabled:bg-ink/20 sm:w-auto sm:min-w-[220px]`}
                  >
                    {preview ? "Add to cart (off in preview)" : selected ? "Add to cart" : "Choose a size"}
                  </button>
                  {added && (
                    <Link to="/shop/cart" className={`${btnGhost} w-full sm:w-auto`}>
                      View cart
                    </Link>
                  )}
                </div>
              </div>
            )}

            {readyInText.trim() && <p className="mt-6 text-[16px] font-bold text-ink/70">{readyInText}</p>}

            {product.description && (
              <div className="mt-8">
                <h2 className={h3Class}>About this design</h2>
                <p className="mt-2 text-[17px] leading-relaxed whitespace-pre-line text-ink/75">{product.description}</p>
              </div>
            )}
            {product.careInstructions && (
              <div className="mt-6">
                <h2 className={h3Class}>Care</h2>
                <p className="mt-2 text-[17px] leading-relaxed whitespace-pre-line text-ink/75">{product.careInstructions}</p>
              </div>
            )}

            <aside className="mt-8 rounded-[18px] border border-ink/10 bg-cream p-5">
              <h2 className={h3Class}>Need customization?</h2>
              <p className="mt-1.5 text-[16px] leading-relaxed text-ink/75">
                Want your own design, names, or shirts for a whole team? We print those to order.
              </p>
              <Link to="/print-services" className={`mt-3 inline-block font-black text-magenta hover:underline ${focus}`}>
                See print services
              </Link>
            </aside>
            <p className="mt-5 text-[15px] text-ink/70">
              <Link to="/shop/policies" className={`font-bold text-magenta underline ${focus}`}>
                Delivery, exchanges and refunds
              </Link>
            </p>
          </div>
        </div>
      </Wrap>
    </Band>
  );
}

export function ShopProductPage({ slug }: { slug: string }) {
  const { data } = useQuery({ ...shopProductQuery(slug, useShopViewer()), placeholderData: keepPreviousData });
  if (!data || data.status === "hidden") return <ShopComingSoon />;
  if (data.status === "not_found") return <ShopProductNotFound />;
  return <ShopProductView key={data.product.id} product={data.product} readyInText={data.readyInText} staffPreview={data.staffPreview} freeDelivery={data.freeDelivery} />;
}
