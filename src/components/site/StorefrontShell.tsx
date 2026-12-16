// The public site's frame: announcement bar, header, page, call-to-action
// band and footer. Used by the root layout and by the Craft Studio live
// preview, so the preview shows exactly what visitors get.

import type { ReactNode } from "react";
import { AnnouncementBar } from "@/components/site/AnnouncementBar";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { CtaBand } from "@/components/site/events/sections";
import { useEventsContent } from "@/lib/storefront/events";

function SiteCtaBand() {
  const events = useEventsContent();
  return <CtaBand events={events} />;
}

/** The quote pages are the destination of the band, so it is left off there.
 *  A guest's photo page (/p/...) has one job, saving the photo, so it is left off there too. */
export function hidesCtaBand(pathname: string): boolean {
  return pathname.startsWith("/quote") || pathname.startsWith("/p/");
}

export function StorefrontShell({ hideCtaBand, children }: { hideCtaBand: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">{children}</main>
      {!hideCtaBand && <SiteCtaBand />}
      <Footer />
    </div>
  );
}
