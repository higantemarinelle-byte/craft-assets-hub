import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/content/site";
import { pageHead } from "@/lib/seo";
import { SHARE_IMAGE_PATH } from "@/lib/storefront/event-photos";
import { Home } from "@/components/site/pages/Home";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: "Craft & Cling — On-site souvenirs and photo booth for events",
      description:
        "Souvenirs your guests make on the spot. Our Pick & Press booth and photo booth are designed around your event's theme. Based in Angeles, Pampanga.",
      path: "/",
      image: `${SITE_URL}${SHARE_IMAGE_PATH}`,
    }),
  component: Home,
});
