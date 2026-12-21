import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

const BASE_URL = "https://craftandcling.shop";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const entries: Array<{ path: string; priority?: string; changefreq?: string }> = [
          { path: "/", priority: "1.0", changefreq: "weekly" },
          { path: "/pick-and-press", priority: "0.9", changefreq: "monthly" },
          { path: "/photo-booth", priority: "0.9", changefreq: "monthly" },
          { path: "/packages", priority: "0.9", changefreq: "monthly" },
          { path: "/quote", priority: "0.8", changefreq: "monthly" },
          { path: "/print-services", priority: "0.7", changefreq: "monthly" },
          { path: "/gallery", priority: "0.7", changefreq: "monthly" },
          { path: "/privacy", priority: "0.3", changefreq: "yearly" },
          { path: "/gang-sheet", priority: "0.8", changefreq: "monthly" },
          { path: "/how-it-works", priority: "0.6", changefreq: "monthly" },
          { path: "/about", priority: "0.5", changefreq: "monthly" },
        ];

        // Craft Shop pages are listed only while the shop is switched on, and
        // only products that are published and past their go-live date.
        try {
          const { readSitemapShopPaths } = await import("@/lib/shop/shop.server");
          for (const path of await readSitemapShopPaths()) {
            entries.push({ path, priority: path === "/shop" ? "0.8" : "0.7", changefreq: "weekly" });
          }
        } catch (error) {
          console.error("[sitemap] shop pages left out", error);
        }

        const urls = entries.map((e) =>
          `  <url>\n    <loc>${BASE_URL}${e.path}</loc>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
        ).join("\n");

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
        return new Response(xml, { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } });
      },
    },
  },
});
