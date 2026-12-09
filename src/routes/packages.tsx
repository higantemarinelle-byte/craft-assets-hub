import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { Packages } from "@/components/site/pages/Packages";

export const Route = createFileRoute("/packages")({
  head: () =>
    pageHead({
      title: "Event packages: Pick & Press and photo booth | Craft & Cling",
      description:
        "Compare our Pick & Press and photo booth packages, or book both as a bundle. Pick a starting point and we'll tailor a quote to your event.",
      path: "/packages",
    }),
  component: Packages,
});
