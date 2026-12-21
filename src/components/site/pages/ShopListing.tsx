// Craft Shop listing: ready-made designs at fixed prices.

import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Band, Wrap, h1Class, leadClass } from "@/components/site/events/ui";
import { ShopProductCard } from "@/components/shop/ShopProductCard";
import { ShopComingSoon, StaffPreviewNote } from "@/components/shop/ShopParts";
import { Input } from "@/components/ui/input";
import { shopListingQuery, useShopViewer } from "@/lib/shop/shop.queries";
import type { ShopProductSummary } from "@/lib/shop/shop-rules";

export type ShopFilter = { category?: string; q?: string };

const chip = (on: boolean) =>
  `min-h-10 rounded-full border-2 px-4 text-[15px] font-bold whitespace-nowrap transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan ${
    on ? "border-ink bg-ink text-cream" : "border-ink/15 bg-card text-ink hover:border-ink"
  }`;

export function ShopListingView({
  products,
  categories,
  filter,
  onFilter,
  staffPreview,
}: {
  products: ShopProductSummary[];
  categories: Array<{ slug: string; name: string }>;
  filter: ShopFilter;
  onFilter: (next: ShopFilter) => void;
  staffPreview: boolean;
}) {
  const [q, setQ] = useState(filter.q ?? "");
  useEffect(() => setQ(filter.q ?? ""), [filter.q]);

  const term = q.trim().toLowerCase();
  const shown = products.filter(
    (p) => (!filter.category || p.categorySlug === filter.category) && (!term || p.name.toLowerCase().includes(term)),
  );
  const withCategory = (category?: string): ShopFilter => ({ ...(category ? { category } : {}), ...(term ? { q: q.trim() } : {}) });

  return (
    <Band>
      <Wrap>
        {staffPreview && <StaffPreviewNote />}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className={h1Class}>Craft Shop</h1>
            <p className={`${leadClass} mt-3`}>Ready-made designs, printed in Angeles, Pampanga.</p>
          </div>
          {products.length > 0 && (
            <div className="w-full md:w-[280px]">
              <label htmlFor="shop-search" className="sr-only">Search designs</label>
              <Input
                id="shop-search"
                type="search"
                value={q}
                placeholder="Search designs"
                className="h-12 rounded-full border-2 border-ink/15 bg-card px-5 text-base"
                onChange={(e) => {
                  const value = e.target.value;
                  setQ(value);
                  onFilter({ ...(filter.category ? { category: filter.category } : {}), ...(value.trim() ? { q: value.trim() } : {}) });
                }}
              />
            </div>
          )}
        </div>

        {categories.length > 1 && (
          <div className="-mx-[max(5vw,16px)] mt-6 overflow-x-auto px-[max(5vw,16px)]">
            <div className="flex gap-2" role="group" aria-label="Filter by type">
              <button type="button" className={chip(!filter.category)} aria-pressed={!filter.category} onClick={() => onFilter(withCategory())}>
                All designs
              </button>
              {categories.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  className={chip(filter.category === c.slug)}
                  aria-pressed={filter.category === c.slug}
                  onClick={() => onFilter(withCategory(c.slug))}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {shown.length > 0 ? (
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {shown.map((p, i) => (
              <li key={p.id} className="min-w-0">
                <ShopProductCard product={p} priority={i < 4} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-10 rounded-[18px] bg-ink/[0.06] px-6 py-12 text-center text-lg font-bold text-ink/70">
            {products.length ? "No designs match that search." : "New designs are on their way. Please check back soon."}
          </p>
        )}
      </Wrap>
    </Band>
  );
}

export function ShopListingPage({ filter, onFilter }: { filter: ShopFilter; onFilter: (next: ShopFilter) => void }) {
  const { data } = useQuery({ ...shopListingQuery(useShopViewer()), placeholderData: keepPreviousData });
  if (!data || data.status === "hidden") return <ShopComingSoon />;
  return (
    <ShopListingView
      products={data.products}
      categories={data.categories}
      filter={filter}
      onFilter={onFilter}
      staffPreview={data.staffPreview}
    />
  );
}
