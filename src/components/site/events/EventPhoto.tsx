// One event photo. A photo picked in Craft Studio (asset ID) wins; otherwise
// the bundled photo is used with srcset so phones get a small file.

import { StorefrontAssetImage } from "@/components/site/StorefrontAssetImage";
import { BUNDLED_PHOTOS } from "@/lib/storefront/event-photos";

type Props = {
  bundled: string;
  assetId?: string | null;
  alt: string;
  /** CSS sizes hint, e.g. "(max-width: 820px) 100vw, 50vw". */
  sizes: string;
  /** True only for the image a visitor sees first. */
  priority?: boolean;
  className?: string;
};

export function EventPhoto({ bundled, assetId, alt, sizes, priority = false, className }: Props) {
  if (assetId) {
    return (
      <StorefrontAssetImage
        assetId={assetId}
        alt={alt}
        className={className}
        {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
      />
    );
  }
  const photo = BUNDLED_PHOTOS[bundled];
  if (!photo) return null;
  const largest = photo.sources[photo.sources.length - 1];
  if (!largest) return null;
  return (
    <img
      src={largest.url}
      srcSet={photo.sources.map((s) => `${s.url} ${s.width}w`).join(", ")}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={alt}
      className={className}
      {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
    />
  );
}
