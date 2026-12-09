import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { About } from "@/components/site/pages/About";

export const Route = createFileRoute("/about")({
  head: () =>
    pageHead({
      title: "About Craft & Cling | Crafted with care. Made to cling.",
      description:
        "Craft & Cling is a customisation team based in Angeles, Pampanga, bringing on-site souvenirs and a photo booth to events, and printing for teams and businesses.",
      path: "/about",
    }),
  ssr: false,
  component: About,
});
