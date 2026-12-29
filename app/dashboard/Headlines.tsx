"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { sectionHeading, textLink } from "@/components/styles";
import type { Article } from "@/lib/editorial";
import { SOURCE_NAMES, pickHeadlines, storyAge } from "@/lib/news";

/** A few stories, loaded after the rest of the page. If they can't load, there's no section. */
export default function Headlines({ city, cityName }: { city: string; cityName: string }) {
  const [stories, setStories] = useState<Article[] | null>(null);

  useEffect(() => {
    fetch(`/api/editorial?city=${encodeURIComponent(city)}`)
      .then((r) => (r.ok ? r.json() : { articles: [] }))
      .then((data) => setStories(pickHeadlines<Article>(data.articles ?? [], 3)))
      .catch(() => setStories([]));
  }, [city]);

  if (!stories?.length) return null;

  return (
    <section className="land">
      <div className="flex items-center justify-between gap-3 mb-1">
        <h2 className={sectionHeading}>Eating in {cityName}</h2>
        <Link href="/press" className={`${textLink} whitespace-nowrap`}>See all news</Link>
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {stories.map((story, i) => (
          // Two on a phone, three on a computer
          <li key={story.url} className={i === 2 ? "hidden sm:block" : undefined}>
            <a href={story.url} target="_blank" rel="noopener noreferrer" className="group flex flex-col gap-2">
              <StoryPicture url={story.imageUrl} source={SOURCE_NAMES[story.source]} />
              <span className="font-bold leading-snug line-clamp-4 group-hover:underline underline-offset-2 [overflow-wrap:anywhere]">{story.title}</span>
              <span className="text-sm text-ink-muted">{[SOURCE_NAMES[story.source], storyAge(story.publishedAt)].filter(Boolean).join(", ")}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StoryPicture({ url, source }: { url: string | null; source: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="block w-full aspect-[4/3] rounded-2xl overflow-hidden bg-slate-faint">
      {url && !broken ? (
        <img src={url} alt="" loading="lazy" onError={() => setBroken(true)} className="w-full h-full object-cover" />
      ) : (
        <span aria-hidden="true" className="w-full h-full flex items-center justify-center p-3 font-sans font-bold text-ink-muted text-center">{source}</span>
      )}
    </span>
  );
}
