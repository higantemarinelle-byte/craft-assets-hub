import { createFileRoute, Outlet, Link, redirect, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  LayoutDashboard,
  Package,
  Tags,
  ShoppingBag,
  Tag,
  Users,
  Palette,
  UserCircle,
  FolderKanban,
  Menu,
  ExternalLink,
  LogOut,
  Layers,
  FileText,
  CalendarHeart,
  ChevronDown,
  Store,
  Settings,
  Calculator,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { isOwnerUser } from "@/lib/permissions";
import { useEffect, useState } from "react";
import { buildGoogleFontsHref } from "@/lib/storefront/fonts";
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetHeader } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useCostingAccess } from "@/components/admin/costing/queries";

export const Route = createFileRoute("/_authenticated/portal-admin")({
  ssr: false,
  beforeLoad: async () => {
    // Verify staff role from DB (client-side gate — server functions re-verify)
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) throw redirect({ to: "/auth" });
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.user.id);
    const list = (roles ?? []).map((r: any) => r.role);
    if (!list.includes("owner") && !list.includes("employee")) {
      throw redirect({ to: "/" });
    }
  },
  // The admin uses Lato whatever fonts the storefront theme has chosen.
  head: () => ({ links: [{ rel: "stylesheet", href: buildGoogleFontsHref(["lato"]) ?? "" }] }),
  component: AdminLayout,
});

type NavItem = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
};

type NavGroups = { top: NavItem[]; team: NavItem[]; older: NavItem[] };

const ADMIN_NAME = "Craft & Cling admin";

const OLDER_TOOLS: NavItem[] = [
  { to: "/portal-admin/projects", label: "Projects", icon: FolderKanban },
  { to: "/portal-admin/quote-requests", label: "Quote Requests (old)", icon: FileText },
  { to: "/portal-admin/products", label: "Products", icon: Package },
  { to: "/portal-admin/categories", label: "Categories", icon: Tags },
  { to: "/portal-admin/customers", label: "Customers", icon: UserCircle },
  { to: "/portal-admin/discounts", label: "Discounts", icon: Tag },
  { to: "/portal-admin/orders", label: "Legacy Orders", icon: ShoppingBag },
  { to: "/portal-admin/gang-sheet/pricing", label: "Gang Sheet Pricing", icon: Layers },
];

const isCurrent = (item: NavItem, pathname: string) =>
  item.exact ? pathname === item.to || pathname === `${item.to}/` : pathname.startsWith(item.to);

function AdminLayout() {
  const { isOwner: hasOwnerRole, user, signOut } = useAuth();
  const isCraftOwner = isOwnerUser(user);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Costing shows only for the owner and staff the owner allowed; the server checks again.
  const canSeeCosting = useCostingAccess().data?.allowed === true;

  const groups: NavGroups = {
    top: [
      { to: "/portal-admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { to: "/portal-admin/event-quotes", label: "Event Quotes", icon: CalendarHeart },
      ...(isCraftOwner ? [{ to: "/portal-admin/craft-studio", label: "Craft Studio", icon: Palette }] : []),
      { to: "/portal-admin/shop-orders", label: "Shop Orders", icon: Store },
      ...(hasOwnerRole && isCraftOwner ? [{ to: "/portal-admin/shop-settings", label: "Shop Settings", icon: Settings }] : []),
      ...(canSeeCosting ? [{ to: "/portal-admin/costing", label: "Costing", icon: Calculator }] : []),
    ],
    team: hasOwnerRole ? [{ to: "/portal-admin/employees", label: "Employees", icon: Users }] : [],
    older: OLDER_TOOLS,
  };

  const inOlderTools = groups.older.some((n) => isCurrent(n, pathname));
  const [olderOpen, setOlderOpen] = useState(inOlderTools);
  useEffect(() => {
    if (inOlderTools) setOlderOpen(true);
  }, [inOlderTools]);

  // Dialogs and menus open outside the layout, so the page body carries the admin look too.
  useEffect(() => {
    document.body.classList.add("craft-admin");
    return () => document.body.classList.remove("craft-admin");
  }, []);

  const currentPage =
    [...groups.top, ...groups.team, ...groups.older].find((n) => isCurrent(n, pathname))?.label ?? ADMIN_NAME;

  const sidebarContent = (
    <SidebarNav
      groups={groups}
      olderOpen={olderOpen}
      onToggleOlder={() => setOlderOpen((v) => !v)}
      onNavigate={() => setMobileOpen(false)}
    />
  );

  return (
    <div className="craft-admin flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 md:z-30 bg-ink text-ink-foreground">
        {sidebarContent}
      </aside>

      {/* Main column */}
      <div className="flex min-h-screen w-full flex-col md:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-card px-4">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="craft-admin w-64 border-ink bg-ink p-0 text-ink-foreground">
              <SheetHeader className="sr-only"><SheetTitle>{ADMIN_NAME}</SheetTitle></SheetHeader>
              {sidebarContent}
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-foreground">{currentPage}</div>
            <div className="truncate text-xs text-muted-foreground">{ADMIN_NAME}</div>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
          >
            <ExternalLink className="h-3.5 w-3.5" /> View site
          </a>
          <button
            onClick={() => signOut()}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-bold text-foreground hover:bg-muted"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </header>

        {/* Workspace */}
        <main className="flex-1 overflow-x-hidden bg-background">
          <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to as any}
      activeOptions={{ exact: !!item.exact }}
      activeProps={{ className: "bg-magenta text-white hover:bg-magenta" }}
      inactiveProps={{ className: "text-ink-foreground/75 hover:bg-ink-foreground/10 hover:text-ink-foreground" }}
      onClick={onNavigate}
      className="flex items-center gap-3 rounded-md px-3 py-2 font-bold transition-colors"
    >
      <Icon className="h-4 w-4 shrink-0" /> {item.label}
    </Link>
  );
}

function SidebarNav({
  groups,
  olderOpen,
  onToggleOlder,
  onNavigate,
}: {
  groups: NavGroups;
  olderOpen: boolean;
  onToggleOlder: () => void;
  onNavigate: () => void;
}) {
  const heading = "px-3 pb-1 pt-5 text-[10px] font-bold uppercase tracking-widest text-ink-foreground/50";
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 flex-col justify-center border-b border-ink-foreground/10 px-5">
        <div className="text-lg font-black leading-none text-white">
          Craft <span className="text-magenta">&amp;</span> Cling
        </div>
        <div className="mt-1 text-[10px] font-bold uppercase tracking-widest text-ink-foreground/60">Admin</div>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 text-sm">
        <div className="space-y-0.5">
          {groups.top.map((item) => <NavLink key={item.to} item={item} onNavigate={onNavigate} />)}
        </div>

        {groups.team.length > 0 && (
          <>
            <div className={heading}>Team</div>
            <div className="space-y-0.5">
              {groups.team.map((item) => <NavLink key={item.to} item={item} onNavigate={onNavigate} />)}
            </div>
          </>
        )}

        <button
          type="button"
          onClick={onToggleOlder}
          aria-expanded={olderOpen}
          className={`${heading} mt-1 flex w-full items-center justify-between rounded-md pb-2 hover:text-ink-foreground`}
        >
          Older tools
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${olderOpen ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
        {olderOpen && (
          <div className="space-y-0.5">
            {groups.older.map((item) => <NavLink key={item.to} item={item} onNavigate={onNavigate} />)}
          </div>
        )}
      </nav>
      <div className="border-t border-ink-foreground/10 px-5 py-3 text-xs text-ink-foreground/60">
        Crafted with care. Made to cling.
      </div>
    </div>
  );
}
