import { Link } from "@tanstack/react-router";
import { ShoppingBag, ShoppingCart, User, LogOut, LayoutDashboard, Menu, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme-context";
import { Button } from "@/components/ui/button";
import { StorefrontAssetImage } from "@/components/site/StorefrontAssetImage";
import { QUOTE_CTA_LABEL, SITE_NAV } from "@/content/site";
import { useStudioPreview } from "@/lib/studio-preview/context";
import { useShopCart } from "@/lib/shop/shop-cart";
import { shopConfigQuery, useShopViewer } from "@/lib/shop/shop.queries";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Events site header. Links and the one "Request a quote" button are set in
// code (src/content/site.ts). Logo, brand name and the sticky setting still
// come from the published Craft Studio theme.

const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan";
const ctaClass = `min-h-11 items-center justify-center rounded-full border-2 border-magenta bg-magenta px-5 text-base font-black whitespace-nowrap text-cream transition hover:border-ink hover:bg-ink ${focus}`;

const SHOP_NAV_ITEM = { label: "Craft Shop", to: "/shop" } as const;
type NavItem = (typeof SITE_NAV)[number] | typeof SHOP_NAV_ITEM;

export function Header() {
  const { count } = useCart();
  // Craft Shop appears in the menu only while it is open to this visitor
  // (switched on in Shop settings, or the visitor is signed-in staff).
  const shopOpen = useQuery(shopConfigQuery(useShopViewer())).data?.open === true;
  const shopCount = useShopCart().count;
  // One more link does not fit beside the quote button on small laptops, so
  // with the shop link the full menu starts at a wider screen.
  const wide = shopOpen;
  const navItems: NavItem[] = [];
  for (const item of SITE_NAV) {
    navItems.push(item);
    if (shopOpen && item.to === "/print-services") navItems.push(SHOP_NAV_ITEM);
  }
  const { user, isStaff, signOut } = useAuth();
  const { theme } = useTheme();
  const name = theme.brand.name || "Craft & Cling";
  const [first, ...rest] = name.split(" ");
  const middle = rest.length ? rest[0] : "";
  const last = rest.slice(1).join(" ");
  const [mobileOpen, setMobileOpen] = useState(false);
  const stickyCls = theme.navigation?.stickyHeader === false ? "" : "sticky top-0 z-40";

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const close = () => setMobileOpen(false);

  // Inside the Craft Studio preview the router is not on the previewed page,
  // so the current link is marked from the previewed path instead.
  const preview = useStudioPreview();
  const previewCurrent = (to: string) => preview.active && (preview.path === to || preview.path.startsWith(`${to}/`));

  return (
    <header className={`${stickyCls} border-b border-ink/10 bg-card`}>
      <div className="mx-auto flex h-[72px] w-full max-w-[1240px] items-center gap-3 px-[max(5vw,16px)] lg:gap-5">
        <Link to="/" onClick={close} className={`flex shrink-0 items-center gap-2 ${focus}`}>
          {theme.brand.logoAssetId || theme.brand.logoUrl ? (
            <StorefrontAssetImage
              assetId={theme.brand.logoAssetId}
              fallbackUrl={theme.brand.logoUrl}
              alt={name}
              className="h-10 w-auto"
            />
          ) : (
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-display text-[21px] font-black leading-none text-ink">{first}</span>
              {middle && (
                <>
                  <span className="text-display text-[21px] font-black leading-none text-magenta">{middle}</span>
                  {last && <span className="text-display text-[21px] font-black leading-none text-ink">{last}</span>}
                </>
              )}
            </div>
          )}
        </Link>

        <nav aria-label="Main" className={`ml-auto hidden items-center gap-1 ${wide ? "xl:flex" : "lg:flex"}`}>
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-lg px-[11px] py-[9px] text-[15px] font-bold whitespace-nowrap text-ink hover:bg-cream hover:text-magenta ${focus}${previewCurrent(item.to) ? " bg-cream text-magenta" : ""}`}
              {...(previewCurrent(item.to) ? { "aria-current": "page" as const } : {})}
              activeProps={{ className: "bg-cream text-magenta", "aria-current": "page" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className={`ml-auto flex items-center gap-1 ${wide ? "xl:ml-0" : "lg:ml-0"}`}>
          {shopOpen && shopCount > 0 && (
            <Link
              to="/shop/cart"
              onClick={close}
              aria-label={`Craft Shop cart, ${shopCount} ${shopCount === 1 ? "item" : "items"}`}
              className={`relative inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink px-3 text-sm font-bold text-ink hover:bg-ink hover:text-cream ${focus}`}
            >
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              <span className="rounded-full bg-magenta px-1.5 text-xs font-bold text-cream">{shopCount}</span>
            </Link>
          )}

          {count > 0 && (
            <Link
              to="/cart"
              onClick={close}
              aria-label={`Project Cart, ${count} ${count === 1 ? "item" : "items"}`}
              className={`relative inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink px-3 text-sm font-bold text-ink hover:bg-ink hover:text-cream ${focus}`}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span className="rounded-full bg-yellow px-1.5 text-xs font-bold text-ink">{count}</span>
            </Link>
          )}

          {theme.navigation?.showAccount !== false &&
            (user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Account" className="size-11">
                    <User className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem asChild>
                    <Link to="/account">
                      <User className="mr-2 h-4 w-4" /> My Projects
                    </Link>
                  </DropdownMenuItem>
                  {isStaff && (
                    <DropdownMenuItem asChild>
                      <Link to="/portal-admin">
                        <LayoutDashboard className="mr-2 h-4 w-4" /> Admin portal
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => { if (!preview.active) void signOut(); }}>
                    <LogOut className="mr-2 h-4 w-4" /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                to="/auth"
                onClick={close}
                className={`grid size-11 place-items-center rounded-full text-ink hover:bg-ink/5 ${focus}`}
                aria-label="Sign in"
              >
                <User className="h-5 w-5" />
              </Link>
            ))}

          <Link to="/quote" className={`${ctaClass} ml-1 hidden ${wide ? "xl:inline-flex" : "lg:inline-flex"}`}>
            {QUOTE_CTA_LABEL}
          </Link>

          <button
            type="button"
            className={`ml-1 grid size-12 place-items-center rounded-[10px] border-2 border-ink bg-card text-ink ${wide ? "xl:hidden" : "lg:hidden"} ${focus}`}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="site-mobile-nav"
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="site-mobile-nav"
          aria-label="Main"
          className={`absolute inset-x-0 top-[72px] flex max-h-[calc(100dvh-72px)] flex-col overflow-y-auto border-b border-ink/10 bg-card px-[max(5vw,16px)] pt-2.5 pb-[18px] ${wide ? "xl:hidden" : "lg:hidden"}`}
        >
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={close}
              className={`rounded-lg p-3 text-lg font-bold text-ink hover:bg-cream hover:text-magenta ${focus}${previewCurrent(item.to) ? " bg-cream text-magenta" : ""}`}
              {...(previewCurrent(item.to) ? { "aria-current": "page" as const } : {})}
              activeProps={{ className: "bg-cream text-magenta", "aria-current": "page" }}
            >
              {item.label}
            </Link>
          ))}
          <Link to="/quote" onClick={close} className={`${ctaClass} mt-2 inline-flex self-start`}>
            {QUOTE_CTA_LABEL}
          </Link>
        </nav>
      )}
    </header>
  );
}
