import { createFileRoute } from "@tanstack/react-router";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCostingAccess, useCostingCatalog } from "@/components/admin/costing/queries";
import { LaborRatesTab, MaterialsTab, RecipesTab } from "@/components/admin/costing/CatalogTabs";
import { SettingsTab } from "@/components/admin/costing/SettingsTab";
import { UnderMarginTab } from "@/components/admin/costing/UnderMarginTab";

const TABS = ["under-margin", "materials", "labor", "recipes", "settings"] as const;
type CostingTab = (typeof TABS)[number];
const TAB_LABELS: Record<CostingTab, string> = {
  "under-margin": "Products under margin",
  materials: "Materials",
  labor: "Labor rates",
  recipes: "Recipes",
  settings: "Settings",
};

export const Route = createFileRoute("/_authenticated/portal-admin/costing")({
  validateSearch: (search: Record<string, unknown>): { tab?: CostingTab } => {
    const raw = search["tab"];
    return (TABS as readonly unknown[]).includes(raw) ? { tab: raw as CostingTab } : {};
  },
  head: () => ({ meta: [{ title: "Costing — Craft & Cling admin" }, { name: "robots", content: "noindex" }] }),
  component: CostingPage,
});

function CostingPage() {
  const access = useCostingAccess();
  if (access.isLoading) return <p className="text-sm text-muted-foreground">Checking access…</p>;
  if (!access.data?.allowed) {
    return (
      <div>
        <h1 className="text-2xl font-black">Costing</h1>
        <p className="mt-2 text-sm text-muted-foreground">You don&apos;t have access to costing. The owner can turn it on for you on the Employees page.</p>
      </div>
    );
  }
  return <CostingTabs />;
}

function CostingTabs() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const current: CostingTab = tab ?? "under-margin";
  const { data, isLoading, error } = useCostingCatalog();

  return (
    <div>
      <h1 className="text-2xl font-black">Costing</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        What each product costs to make, and whether its price meets your margin. Private to the owner and staff the owner allows.
      </p>
      <Tabs
        className="mt-5"
        value={current}
        onValueChange={(value) => void navigate({ to: ".", search: { tab: value as CostingTab } })}
      >
        <TabsList className="h-auto flex-wrap justify-start">
          {TABS.map((t) => <TabsTrigger key={t} value={t}>{TAB_LABELS[t]}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="under-margin" className="mt-5"><UnderMarginTab /></TabsContent>
        {(["materials", "labor", "recipes", "settings"] as const).map((t) => (
          <TabsContent key={t} value={t} className="mt-5">
            {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
            {error && (
              <p role="alert" className="rounded-md border border-border bg-card p-3 text-sm">
                {error instanceof Error ? error.message : "Costing could not be loaded."}
              </p>
            )}
            {data && t === "materials" && <MaterialsTab catalog={data.catalog} />}
            {data && t === "labor" && <LaborRatesTab catalog={data.catalog} />}
            {data && t === "recipes" && <RecipesTab catalog={data.catalog} />}
            {data && t === "settings" && <SettingsTab settings={data.settings} />}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
