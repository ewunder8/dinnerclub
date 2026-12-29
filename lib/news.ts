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

const LEAD_PICTURE_WIDTH = "1000";

/** The same picture, big enough for the top of the page */
export function widerPicture(address: string): string {
  const url = new URL(address);
  if (!url.searchParams.has("w")) return address;
  url.searchParams.set("w", LEAD_PICTURE_WIDTH);
  return url.href;
}

/** The newest story with a picture goes on top. Without any, the newest does. */
export function leadFirst<T extends { imageUrl: string | null }>(stories: T[]): { lead: T | null; rest: T[] } {
  const lead = stories.find((story) => story.imageUrl) ?? stories[0] ?? null;
  return { lead, rest: stories.filter((story) => story !== lead) };
}

const NAMED: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

/** Some feeds send "New Year&#8217;s". Goes over the text once, so "&amp;amp;" stays what the writer typed. */
export function plainText(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (code, decimal, hex, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? code;
    const point = decimal ? Number(decimal) : parseInt(hex, 16);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : code;
  });
}

const INTRO_LENGTH = 200;

/** A story's first lines as plain words, without the photo's caption or "The post … appeared first on …" */
export function storyIntro(html: string | null | undefined): string {
  const text = plainText(
    (html ?? "")
      .replace(/<figure\b[\s\S]*?<\/figure>/gi, " ")
      .replace(/<p>The post [\s\S]*?appeared first on[\s\S]*?<\/p>/gi, " ")
      .replace(/<\/(?:p|h\d|li|div)>|<br\b[^>]*>/gi, " ")
      .replace(/<[^>]+>/g, "")
  ).replace(/\s+/g, " ").replace(/ ?\[(?:…|\.\.\.)\]$/, "…").trim();
  return text.length <= INTRO_LENGTH ? text : `${text.slice(0, INTRO_LENGTH + 1).replace(/[\s,;:.]+\S*$/, "")}…`;
}
