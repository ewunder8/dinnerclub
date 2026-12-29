"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { plainButton, textLink } from "@/components/styles";
import { removePlace } from "@/app/clubs/[id]/place-actions";
import type { Article } from "@/lib/editorial";
import { SOURCE_NAMES, leadFirst, storyAge, widerPicture } from "@/lib/news";
import { shareLink } from "@/lib/share-link";
import { cn } from "@/lib/utils";
import NewsLoading from "./NewsLoading";
import SaveFromStory, { type SavedPlace } from "./SaveFromStory";

export type NewsClub = { id: string; name: string; emoji: string | null; color: string | null; /** Google's ids of what's on its wishlist */ saved: string[] };

const PAGE_SIZE = 10;

export default function NewsFeed({ city, cityName, clubs: firstClubs }: { city: string; cityName: string; clubs: NewsClub[] }) {
  const [stories, setStories] = useState<Article[] | "loading" | "failed">("loading");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [clubs, setClubs] = useState(firstClubs);
  const [saving, setSaving] = useState<Article | null>(null);
  /** Addresses of stories a place was saved from. Forgotten on reload */
  const [done, setDone] = useState<string[]>([]);
  const firstNew = useRef<HTMLAnchorElement>(null);

  const load = useCallback(() => {
    setStories("loading");
    fetch(`/api/editorial?city=${encodeURIComponent(city)}`)
      .then((r) => { if (!r.ok) throw new Error(`News failed: ${r.status}`); return r.json(); })
      .then((data) => setStories(data.articles ?? []))
      .catch(() => setStories("failed"));
  }, [city]);
  useEffect(load, [load]);

  // The button may be gone after the last ones, so the keyboard goes to the first new story
  useEffect(() => { if (visible > PAGE_SIZE) firstNew.current?.focus({ preventScroll: true }); }, [visible]);

  const setSaved = (clubId: string, change: (saved: string[]) => string[]) =>
    setClubs((all) => all.map((club) => (club.id === clubId ? { ...club, saved: change(club.saved) } : club)));

  const saved = (story: Article, { club, place, savedId }: SavedPlace) => {
    setSaving(null);
    setSaved(club.id, (ids) => [...ids, place.place_id]);
    setDone((urls) => [...urls, story.url]);
    const undo = async () => {
      const { error } = await removePlace({ clubId: club.id, savedId }).catch(() => ({ error: "That's still on the wishlist. Check your connection, then try again." }));
      if (error) return void toast.error(error);
      setSaved(club.id, (ids) => ids.filter((id) => id !== place.place_id));
      setDone((urls) => { const i = urls.lastIndexOf(story.url); return urls.filter((_, at) => at !== i); });
      toast.success(`${place.name} is off the ${club.name} wishlist.`);
    };
    toast.success(`${place.name} is on the ${club.name} wishlist.`, { duration: 8000, action: { label: "Undo", onClick: undo } });
  };

  if (stories === "loading") return <NewsLoading />;
  if (stories === "failed") {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p>The news isn&apos;t loading right now.</p>
        <button type="button" onClick={load} className={cn(plainButton, "w-auto")}>Try again</button>
      </div>
    );
  }
  const { lead, rest } = leadFirst(stories);
  if (!lead) return <p className="text-ink-muted">No new stories right now.</p>;

  const actions = (story: Article) => <StoryActions story={story} saved={done.includes(story.url)} onSave={() => setSaving(story)} />;
  const shown = rest.slice(0, visible - 1);

  return (
    <>
      <article>
        <a href={lead.url} target="_blank" rel="noopener noreferrer" className="group flex flex-col gap-3 rounded-2xl">
          <Picture address={lead.imageUrl && widerPicture(lead.imageUrl)} className="w-full aspect-[16/10] rounded-2xl" />
          <h3 className="font-sans text-[22px] font-extrabold leading-tight group-hover:underline underline-offset-4 [overflow-wrap:anywhere]">{lead.title}</h3>
          {lead.excerpt && <span className="line-clamp-3">{lead.excerpt}</span>}
          <Byline story={lead} />
        </a>
        {actions(lead)}
      </article>
      <ul className="border-t border-black/8">
        {shown.map((story, i) => (
          <li key={story.url} className="border-b border-black/8 pt-4 pb-1.5">
            <article>
              <a
                ref={i === visible - 1 - PAGE_SIZE ? firstNew : undefined}
                href={story.url} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-4 rounded-xl"
              >
                <span className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <h3 className="font-body text-[17px] font-bold leading-snug group-hover:underline underline-offset-2 [overflow-wrap:anywhere]">{story.title}</h3>
                  <Byline story={story} />
                </span>
                <Picture address={story.imageUrl} className="shrink-0 w-24 h-24 rounded-xl" />
              </a>
              {actions(story)}
            </article>
          </li>
        ))}
      </ul>
      {shown.length < rest.length && <button type="button" onClick={() => setVisible((n) => n + PAGE_SIZE)} className={plainButton}>Show more stories</button>}
      {saving && <SaveFromStory key={saving.url} headline={saving.title} cityName={cityName} clubs={clubs} onClose={() => setSaving(null)} onSaved={(place) => saved(saving, place)} />}
    </>
  );
}

function Byline({ story }: { story: Article }) {
  return <span className="text-[15px] text-ink-muted">{[SOURCE_NAMES[story.source], storyAge(story.publishedAt)].filter(Boolean).join(", ")}<span className="sr-only">. Opens in a new tab</span></span>;
}

function StoryActions({ story, saved, onSave }: { story: Article; saved: boolean; onSave: () => void }) {
  return (
    <div className="flex gap-6">
      <button type="button" onClick={onSave} aria-label={saved ? `Saved. Save another place from: ${story.title}` : `Save a place from: ${story.title}`} className={textLink}>{saved ? "Saved" : "Save a place"}</button>
      <button type="button" onClick={() => shareLink({ title: story.title, text: story.title, url: story.url })} aria-label={`Share: ${story.title}`} className={textLink}>Share</button>
    </div>
  );
}

/** Nothing at all when there's no picture, or it won't load: the words take its place. */
function Picture({ address, className }: { address: string | null; className: string }) {
  const [broken, setBroken] = useState(false);
  if (!address || broken) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={address} alt="" loading="lazy" onError={() => setBroken(true)} className={cn("object-cover bg-snow", className)} />;
}
