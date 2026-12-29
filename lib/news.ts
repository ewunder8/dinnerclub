// ============================================================
// DinnerClub — Restaurant news rules
// Which cities have news, which picture to show, how old is too old.
// Pure, so tests can load it. Fetching the feeds is in lib/editorial.ts.
// ============================================================

// Only cities with enough new stories. To add one, give it an entry here and
// its feeds in SOURCES_BY_CITY in lib/editorial.ts.
const NEWS_CITIES = {
  "chicago":     { name: "Chicago",     nicknames: [],                       states: ["il", "illinois"] },
  "new york":    { name: "New York",    nicknames: ["nyc", "new york city"], states: ["ny", "new york"] },
  "los angeles": { name: "Los Angeles", nicknames: ["la"],                   states: ["ca", "california"] },
};

export type NewsCity = keyof typeof NEWS_CITIES;

/** The news city someone means by "Chicago, IL" or "NYC", or null if we don't cover it. */
export function newsCity(city: string | null | undefined): NewsCity | null {
  const text = (city ?? "")
    .toLowerCase()
    .replace(/\./g, "")
    .split(/[\s,]+/)
    .filter(Boolean)
    .join(" ")
    .replace(/ (usa|us|united states)$/, "");

  for (const [key, { nicknames, states }] of Object.entries(NEWS_CITIES)) {
    for (const name of [key, ...nicknames]) {
      if (text === name || states.some((state) => text === `${name} ${state}`)) return key as NewsCity;
    }
  }
  return null;
}

export function newsCityName(city: NewsCity): string {
  return NEWS_CITIES[city].name;
}

/** Every city with news, for "covers Chicago, New York and Los Angeles so far". */
export function newsCityNames(): string {
  const names = Object.values(NEWS_CITIES).map((c) => c.name);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
}

// Feeds link to full-size photos, some over 4 MB. These two hosts can send smaller ones.
const PICTURE_WIDTH = 400;

function smallPicture(address: string | null | undefined): string | null {
  let url: URL;
  try {
    url = new URL(address ?? "");
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;

  if (url.hostname.endsWith(".eater.com") || /^i\d\.wp\.com$/.test(url.hostname)) {
    url.searchParams.delete("fit");
    url.searchParams.delete("resize");
    url.searchParams.set("w", String(PICTURE_WIDTH));
  }
  return url.href;
}

const MIN_PICTURE_WIDTH = 200;

type Attachment = { url?: string; type?: string; medium?: string };

/** A picture the feed attached to a story, or else the first real one inside the article. */
export function articlePicture({ attached = [], html }: {
  attached?: (Attachment | undefined)[];
  html?: string | null;
}): string | null {
  for (const file of attached) {
    // Feeds attach sound and video the same way
    if (!file || (file.type ?? "image/").split("/")[0] !== "image" || (file.medium ?? "image") !== "image") continue;
    const picture = smallPicture(file.url);
    if (picture) return picture;
  }

  for (const [tag] of (html ?? "").matchAll(/<img\b[^>]*>/gi)) {
    const width = tag.match(/\swidth=["']?(\d+)/i)?.[1];
    if (width && Number(width) < MIN_PICTURE_WIDTH) continue; // tracking pixels, icons

    const src = tag.match(/\ssrc=(?:"([^"]*)"|'([^']*)')/i);
    const picture = smallPicture((src?.[1] ?? src?.[2])?.replace(/&(?:amp|#0?38);/g, "&"));
    if (picture) return picture;
  }
  return null;
}

const MAX_AGE_DAYS = 60;

export function isRecent(publishedAt: string | null | undefined, now: Date = new Date()): boolean {
  const published = Date.parse(publishedAt ?? "");
  return !Number.isNaN(published) && now.getTime() - published <= MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

export const SOURCE_NAMES: Record<string, string> = { eater: "Eater", blockclub: "Block Club Eats", resy: "Resy" };

const DAY_MS = 24 * 60 * 60 * 1000;

/** The dashboard's few stories: the newest with a picture, topped up with ones without. Nothing over two weeks old. */
export function pickHeadlines<T extends { publishedAt: string | null; imageUrl: string | null }>(stories: T[], count: number, now: Date = new Date()): T[] {
  const time = (s: T) => Date.parse(s.publishedAt ?? "");
  return stories
    .filter((s) => now.getTime() - time(s) <= 14 * DAY_MS)
    .sort((a, b) => Number(!a.imageUrl) - Number(!b.imageUrl) || time(b) - time(a))
    .slice(0, count);
}

/** "today", "yesterday", "4 days ago", then the date */
export function storyAge(publishedAt: string | null | undefined, now: Date = new Date()): string | null {
  const published = new Date(publishedAt ?? "");
  if (Number.isNaN(published.getTime())) return null;
  const days = Math.floor((now.getTime() - published.getTime()) / DAY_MS);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return published.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
