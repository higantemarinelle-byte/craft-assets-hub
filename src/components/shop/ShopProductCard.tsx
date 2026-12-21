import { Link } from "@tanstack/react-router";
import { peso, type ShopProductSummary } from "@/lib/shop/shop-rules";
import { ShopImage, stageClass } from "./ShopParts";

export function ShopProductCard({ product, priority = false }: { product: ShopProductSummary; priority?: boolean }) {
  return (
    <Link
      to="/shop/$slug"
      params={{ slug: product.slug }}
      className="group block rounded-[18px] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-cyan"
    >
      <div className={stageClass}>
        <ShopImage
          src={product.image}
          alt={product.name}
          priority={priority}
          className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.03]"
        />
        {product.soldOut && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-ink px-2.5 py-1 text-xs font-black text-cream">Sold out</span>
        )}
      </div>
      <div className="mt-3 min-w-0">
        <div className="truncate text-[16px] font-black text-ink group-hover:text-magenta">{product.name}</div>
        <div className="mt-0.5 text-[15px] font-bold text-ink/70">
          {product.hasPriceRange ? "From " : ""}
          {peso(product.fromPrice)}
        </div>
        {product.colors.length > 1 && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Colours">
            {product.colors.slice(0, 6).map((c) => (
              <li
                key={c.name}
                title={c.name}
                className="size-4 rounded-full border border-ink/25"
                style={c.hex ? { backgroundColor: c.hex } : undefined}
              >
                <span className="sr-only">{c.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Link>
  );
}
