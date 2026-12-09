import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { PhotoBooth } from "@/components/site/pages/PhotoBooth";

export const Route = createFileRoute("/photo-booth")({
  head: () =>
    pageHead({
      title: "Photo booth for events | Craft & Cling",
      description:
        "Instant 4R prints or half-4R strips with a print layout matched to your event's theme, plus backdrop, props and our staff on site. Request a quote.",
      path: "/photo-booth",
    }),
  component: PhotoBooth,
});
