// Pure helpers for tracking Asset ID references embedded in the theme.
// Save flow: extract refs → diff against last snapshot → sync (draft or
// published scope) via server functions.

import type { Theme } from "../theme";
import type { AssetSourceType, UsageScope } from "./assets";

export type AssetRef = {
  assetId: string;
  source_type: AssetSourceType;
  source_id: string | null;
  field_path: string;
};

/**
 * Extract every AssetId reference embedded in a Theme.
 *
 * Initial tracked fields:
 *  - brand.logoAssetId
 *  - home.hero.imageAssetId
 *
 * Extend this function (not its call sites) as more sections learn about
 * Asset IDs — gallery, campaigns, navigation, footer, product.
 */
export function extractAssetRefs(theme: Theme | undefined | null): AssetRef[] {
  if (!theme) return [];
  const refs: AssetRef[] = [];

  const logoId = (theme.brand as any)?.logoAssetId as string | null | undefined;
  if (logoId) {
    refs.push({
      assetId: logoId,
      source_type: "theme",
      source_id: null,
      field_path: "brand.logoAssetId",
    });
  }

  const heroId = (theme.home?.hero as any)?.imageAssetId as string | null | undefined;
  if (heroId) {
    refs.push({
      assetId: heroId,
      source_type: "theme",
      source_id: null,
      field_path: "home.hero.imageAssetId",
    });
  }

  const footerLogoId = (theme as any)?.footerV2?.logoAssetId as string | null | undefined;
  if (footerLogoId) {
    refs.push({
      assetId: footerLogoId,
      source_type: "theme",
      source_id: null,
      field_path: "footerV2.logoAssetId",
    });
  }

  const events = (theme as any)?.events;
  const collage: any[] = Array.isArray(events?.home?.hero?.collage) ? events.home.hero.collage : [];
  collage.forEach((slot, i) => {
    if (slot?.assetId) {
      refs.push({ assetId: slot.assetId, source_type: "theme", source_id: null, field_path: `events.home.hero.collage.${i}.assetId` });
    }
  });
  const gallery: any[] = Array.isArray(events?.gallery?.photos) ? events.gallery.photos : [];
  gallery.forEach((photo) => {
    if (photo?.assetId) {
      refs.push({ assetId: photo.assetId, source_type: "theme", source_id: null, field_path: `events.gallery.photos.${photo.id ?? "photo"}.assetId` });
    }
  });

  const eventRef = (assetId: unknown, field_path: string) => {
    if (typeof assetId === "string" && assetId) refs.push({ assetId, source_type: "theme", source_id: null, field_path });
  };
  const steps: any[] = Array.isArray(events?.home?.steps) ? events.home.steps : [];
  steps.forEach((step, i) => eventRef(step?.assetId, `events.home.steps.${i}.assetId`));
  eventRef(events?.home?.themeBlock?.photo?.assetId, "events.home.themeBlock.photo.assetId");
  const strip: any[] = Array.isArray(events?.home?.strip) ? events.home.strip : [];
  strip.forEach((slot, i) => eventRef(slot?.assetId, `events.home.strip.${i}.assetId`));
  eventRef(events?.pages?.pickPress?.photo?.assetId, "events.pages.pickPress.photo.assetId");

  return refs;
}

function refKey(r: AssetRef, scope: UsageScope): string {
  return `${scope}::${r.source_type}::${r.source_id ?? ""}::${r.field_path}::${r.assetId}`;
}

export type UsageDiff = { added: AssetRef[]; removed: AssetRef[] };

export function diffUsage(prev: AssetRef[], next: AssetRef[], scope: UsageScope): UsageDiff {
  const prevMap = new Map(prev.map((r) => [refKey(r, scope), r]));
  const nextMap = new Map(next.map((r) => [refKey(r, scope), r]));
  const added: AssetRef[] = [];
  const removed: AssetRef[] = [];
  for (const [k, r] of nextMap) if (!prevMap.has(k)) added.push(r);
  for (const [k, r] of prevMap) if (!nextMap.has(k)) removed.push(r);
  return { added, removed };
}