import { SITE_URL } from "@/content/site";
import { SHARE_IMAGE_PATH } from "@/lib/storefront/event-photos";
import { useEventsContent } from "@/lib/storefront/events";
import { CtaBand } from "@/components/site/events/sections";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { CartProvider } from "@/lib/cart";
import { AuthProvider } from "@/lib/auth";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { AnnouncementBar } from "@/components/site/AnnouncementBar";
import { ThemeProvider } from "@/lib/theme-context";
import { StorefrontThemeScope } from "@/components/site/StorefrontThemeScope";
import { useRouterState } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="max-w-md text-center">
        <div className="text-display text-[8rem] leading-none text-magenta">404</div>
        <h2 className="mt-2 text-display text-2xl">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md border-2 border-ink bg-ink px-4 py-2 text-sm font-semibold text-cream hover:bg-magenta hover:border-magenta"
          >
            Back to shop
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: import("@tanstack/react-router").ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="max-w-md text-center">
        <h1 className="text-display text-2xl">Something jammed the press</h1>
        <p className="mt-2 text-sm text-muted-foreground">Try again or head home.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="rounded-md border-2 border-ink bg-ink px-4 py-2 text-sm font-semibold text-cream hover:bg-magenta hover:border-magenta"
          >
            Try again
          </button>
          <a href="/" className="rounded-md border-2 border-ink bg-cream px-4 py-2 text-sm font-semibold text-ink hover:bg-yellow">Go home</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Craft & Cling — On-site souvenirs and photo booth for events" },
      { name: "description", content: "Pick & Press souvenir booth and photo booth for events, designed around your theme. Based in Angeles, Pampanga. Request a quote." },
      { property: "og:title", content: "Craft & Cling — On-site souvenirs and photo booth for events" },
      { property: "og:description", content: "Pick & Press souvenir booth and photo booth for events, designed around your theme. Based in Angeles, Pampanga. Request a quote." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Craft & Cling — On-site souvenirs and photo booth for events" },
      { name: "twitter:description", content: "Pick & Press souvenir booth and photo booth for events, designed around your theme. Based in Angeles, Pampanga. Request a quote." },
      { property: "og:image", content: `${SITE_URL}${SHARE_IMAGE_PATH}` },
      { name: "twitter:image", content: `${SITE_URL}${SHARE_IMAGE_PATH}` },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function SiteCtaBand() {
  const events = useEventsContent();
  return <CtaBand events={events} />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAdmin = pathname.startsWith("/portal-admin");
  // The quote pages are the destination of the band, so it is left off there.
  const hideCtaBand = pathname.startsWith("/quote");
  const storefrontShell = (
    <div className="flex min-h-screen flex-col">
      <AnnouncementBar />
      <Header />
      <main className="flex-1"><Outlet /></main>
      {!hideCtaBand && <SiteCtaBand />}
      <Footer />
    </div>
  );
  const adminShell = (
    <div className="min-h-screen"><Outlet /></div>
  );
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <CartProvider>
            {isAdmin ? adminShell : <StorefrontThemeScope>{storefrontShell}</StorefrontThemeScope>}
            <Toaster />
          </CartProvider>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
