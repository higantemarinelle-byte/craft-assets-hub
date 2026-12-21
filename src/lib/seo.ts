import { SITE_URL } from "@/content/site";
import {
  SHARE_IMAGE_ALT,
  SHARE_IMAGE_HEIGHT,
  SHARE_IMAGE_TYPE,
  SHARE_IMAGE_WIDTH,
} from "@/lib/storefront/brand";

/** Standard head for a public content page: title, description, share tags
 *  and a self-referencing canonical. */
export function pageHead(opts: {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageType?: string;
  imageAlt?: string;
}) {
  const url = `${SITE_URL}${opts.path}`;
  return {
    meta: [
      { title: opts.title },
      { name: "description", content: opts.description },
      { property: "og:title", content: opts.title },
      { property: "og:description", content: opts.description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: opts.title },
      { name: "twitter:description", content: opts.description },
      ...(opts.image
        ? [
            { property: "og:image", content: opts.image },
            { name: "twitter:image", content: opts.image },
            { property: "og:image:width", content: String(opts.imageWidth ?? SHARE_IMAGE_WIDTH) },
            { property: "og:image:height", content: String(opts.imageHeight ?? SHARE_IMAGE_HEIGHT) },
            { property: "og:image:type", content: opts.imageType ?? SHARE_IMAGE_TYPE },
            { property: "og:image:alt", content: opts.imageAlt ?? SHARE_IMAGE_ALT },
          ]
        : []),
      ...(opts.noindex ? [{ name: "robots", content: "noindex" }] : []),
    ],
    links: opts.noindex ? [] : [{ rel: "canonical", href: url }],
  };
}
