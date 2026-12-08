// Bundled event photos (CDN pointers). Generated list — one entry per photo,
// each in three widths for srcset. Captions and alt text live in theme.ts.

import p01w640 from "@/assets/events/event-photo-01-640.jpg.asset.json";
import p01w1200 from "@/assets/events/event-photo-01-1200.jpg.asset.json";
import p01w2000 from "@/assets/events/event-photo-01-2000.jpg.asset.json";
import p02w640 from "@/assets/events/event-photo-02-640.jpg.asset.json";
import p02w1200 from "@/assets/events/event-photo-02-1200.jpg.asset.json";
import p02w2000 from "@/assets/events/event-photo-02-2000.jpg.asset.json";
import p03w640 from "@/assets/events/event-photo-03-640.jpg.asset.json";
import p03w1200 from "@/assets/events/event-photo-03-1200.jpg.asset.json";
import p03w2000 from "@/assets/events/event-photo-03-2000.jpg.asset.json";
import p04w640 from "@/assets/events/event-photo-04-640.jpg.asset.json";
import p04w1200 from "@/assets/events/event-photo-04-1200.jpg.asset.json";
import p04w2000 from "@/assets/events/event-photo-04-2000.jpg.asset.json";
import p05w640 from "@/assets/events/event-photo-05-640.jpg.asset.json";
import p05w1200 from "@/assets/events/event-photo-05-1200.jpg.asset.json";
import p05w2000 from "@/assets/events/event-photo-05-2000.jpg.asset.json";
import p06w480 from "@/assets/events/event-photo-06-480.jpg.asset.json";
import p06w900 from "@/assets/events/event-photo-06-900.jpg.asset.json";
import p06w1333 from "@/assets/events/event-photo-06-1333.jpg.asset.json";
import p07w640 from "@/assets/events/event-photo-07-640.jpg.asset.json";
import p07w1200 from "@/assets/events/event-photo-07-1200.jpg.asset.json";
import p07w2000 from "@/assets/events/event-photo-07-2000.jpg.asset.json";
import p08w480 from "@/assets/events/event-photo-08-480.jpg.asset.json";
import p08w900 from "@/assets/events/event-photo-08-900.jpg.asset.json";
import p08w1333 from "@/assets/events/event-photo-08-1333.jpg.asset.json";
import p09w640 from "@/assets/events/event-photo-09-640.jpg.asset.json";
import p09w1200 from "@/assets/events/event-photo-09-1200.jpg.asset.json";
import p09w2000 from "@/assets/events/event-photo-09-2000.jpg.asset.json";
import p10w640 from "@/assets/events/event-photo-10-640.jpg.asset.json";
import p10w1200 from "@/assets/events/event-photo-10-1200.jpg.asset.json";
import p10w2000 from "@/assets/events/event-photo-10-2000.jpg.asset.json";
import share from "@/assets/events/event-share-1200x630.jpg.asset.json";

export type BundledPhoto = {
  id: string;
  width: number;
  height: number;
  sources: Array<{ url: string; width: number }>;
};

export const BUNDLED_PHOTOS: Record<string, BundledPhoto> = {
  "01": { id: "01", width: 2000, height: 1333, sources: [{ url: p01w640.url, width: 640 }, { url: p01w1200.url, width: 1200 }, { url: p01w2000.url, width: 2000 }] },
  "02": { id: "02", width: 2000, height: 1741, sources: [{ url: p02w640.url, width: 640 }, { url: p02w1200.url, width: 1200 }, { url: p02w2000.url, width: 2000 }] },
  "03": { id: "03", width: 2000, height: 1333, sources: [{ url: p03w640.url, width: 640 }, { url: p03w1200.url, width: 1200 }, { url: p03w2000.url, width: 2000 }] },
  "04": { id: "04", width: 2000, height: 1333, sources: [{ url: p04w640.url, width: 640 }, { url: p04w1200.url, width: 1200 }, { url: p04w2000.url, width: 2000 }] },
  "05": { id: "05", width: 2000, height: 1333, sources: [{ url: p05w640.url, width: 640 }, { url: p05w1200.url, width: 1200 }, { url: p05w2000.url, width: 2000 }] },
  "06": { id: "06", width: 1333, height: 2000, sources: [{ url: p06w480.url, width: 480 }, { url: p06w900.url, width: 900 }, { url: p06w1333.url, width: 1333 }] },
  "07": { id: "07", width: 2000, height: 1333, sources: [{ url: p07w640.url, width: 640 }, { url: p07w1200.url, width: 1200 }, { url: p07w2000.url, width: 2000 }] },
  "08": { id: "08", width: 1333, height: 2000, sources: [{ url: p08w480.url, width: 480 }, { url: p08w900.url, width: 900 }, { url: p08w1333.url, width: 1333 }] },
  "09": { id: "09", width: 2000, height: 1333, sources: [{ url: p09w640.url, width: 640 }, { url: p09w1200.url, width: 1200 }, { url: p09w2000.url, width: 2000 }] },
  "10": { id: "10", width: 2000, height: 1333, sources: [{ url: p10w640.url, width: 640 }, { url: p10w1200.url, width: 1200 }, { url: p10w2000.url, width: 2000 }] },
};

export const BUNDLED_PHOTO_IDS = Object.keys(BUNDLED_PHOTOS).sort();

/** 1200x630 crop of photo 01 for link previews (path on the site's own domain). */
export const SHARE_IMAGE_PATH = share.url;
