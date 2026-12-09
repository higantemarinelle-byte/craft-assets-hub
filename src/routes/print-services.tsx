import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { PrintServices } from "@/components/site/pages/PrintServices";

export const Route = createFileRoute("/print-services")({
  head: () =>
    pageHead({
      title: "Print services: shirts, business cards, IDs and brochures | Craft & Cling",
      description:
        "Beyond events, Craft & Cling prints shirts, business cards, IDs and brochures for teams, schools and businesses. Request a quote.",
      path: "/print-services",
    }),
  component: PrintServices,
});
