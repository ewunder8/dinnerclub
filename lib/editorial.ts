import Parser from "rss-parser";
import { articlePicture, isRecent, type NewsCity } from "@/lib/news";

export type Article = {
  title: string;
  url: string;
  excerpt: string;
  imageUrl: string | null;
  publishedAt: string; // ISO string for serialization
  source: "eater" | "blockclub" | "resy";
};

// Cities suggested when someone types where they live or eat. Any other city
// works too. Which ones have news is decided in lib/news.ts.
export const SUPPORTED_CITIES = [
  "chicago",
  "los angeles",
  "new york",
  "san francisco",
  "miami",
  "austin",
  "seattle",
  "boston",
  "washington dc",
  "dallas",
  "denver",
  "las vegas",
  "new orleans",
  "philadelphia",
  "atlanta",
  "houston",
  "nashville",
  "portland",
  "minneapolis",
] as const;

type Source = { key: Article["source"]; url: string };

const SOURCES_BY_CITY: Record<NewsCity, Source[]> = {
  "chicago": [
    { key: "eater",     url: "https://chicago.eater.com/rss/index.xml" },
    { key: "blockclub", url: "https://blockclubchicago.org/category/restaurants-bars/feed/" },
    { key: "resy",      url: "https://blog.resy.com/city/chicago/feed/" },
  ],
  "new york": [
    { key: "eater", url: "https://ny.eater.com/rss/index.xml" },
    { key: "resy",  url: "https://blog.resy.com/city/new-york/feed/" },
  ],
  "los angeles": [
    { key: "eater", url: "https://la.eater.com/rss/index.xml" },
    { key: "resy",  url: "https://blog.resy.com/city/los-angeles/feed/" },
  ],
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const parser = new Parser<Record<string, any>, Record<string, any>>({
  timeout: 8000,
  customFields: {
    item: [
      ["media:content", "mediaContent"],
      ["media:thumbnail", "mediaThumbnail"],
    ],
  },
});

async function fetchFeed(source: Source): Promise<Article[]> {
  const feed = await parser.parseURL(source.url);
  return (feed.items ?? [])
    .slice(0, 15)
    .map((item) => {
      const imageUrl = articlePicture({
        attached: [item.mediaContent?.$, item.mediaThumbnail?.$, item.enclosure],
        html: item["content:encoded"] ?? item.content,
      });

      const rawExcerpt: string =
        item.contentSnippet ?? item.summary ?? item.content ?? "";
      const excerpt = rawExcerpt.replace(/<[^>]+>/g, "").slice(0, 200).trim();

      return {
        title: (item.title ?? "").trim(),
        url: item.link ?? "",
        excerpt,
        imageUrl,
        publishedAt: item.isoDate ?? item.pubDate ?? "",
        source: source.key,
      };
    })
    .filter((a) => a.title && /^https?:/.test(a.url) && isRecent(a.publishedAt));
}

type CacheEntry = { articles: Article[]; fetchedAt: number };
const cache = new Map<NewsCity, CacheEntry>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

export async function getEditorialArticles(city: NewsCity): Promise<Article[]> {
  const now = Date.now();
  const cached = cache.get(city);
  if (cached && now - cached.fetchedAt < CACHE_TTL) return cached.articles;

  const sources = SOURCES_BY_CITY[city];
  const results = await Promise.allSettled(sources.map(fetchFeed));
  results.forEach((r, i) => {
    if (r.status === "rejected") console.error(`News feed failed: ${sources[i].url}`, r.reason);
  });

  // Every feed down: show the last good news if there is any, and don't remember the failure
  if (results.every((r) => r.status === "rejected")) {
    if (cached) return cached.articles;
    throw new Error(`No news feeds are working for ${city}`);
  }

  const articles = results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  cache.set(city, { articles, fetchedAt: now });
  return articles;
}
