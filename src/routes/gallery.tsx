import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { Gallery } from "@/components/site/pages/Gallery";

export const Route = createFileRoute("/gallery")({
  head: () =>
    pageHead({
      title: "Gallery: our Pick & Press booth at events | Craft & Cling",
      description: "Photos of the Craft & Cling Pick & Press booth at a themed event: guests choosing designs, pressing and finished souvenirs.",
      path: "/gallery",
    }),
  component: Gallery,
});
