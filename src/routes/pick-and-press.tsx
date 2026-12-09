import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { PickAndPress } from "@/components/site/pages/PickAndPress";

export const Route = createFileRoute("/pick-and-press")({
  head: () =>
    pageHead({
      title: "Pick & Press souvenir booth for events | Craft & Cling",
      description:
        "An on-site souvenir station: guests choose an item and designs made for your theme, and our team heat-presses it on the spot. Based in Angeles, Pampanga.",
      path: "/pick-and-press",
    }),
  component: PickAndPress,
});
