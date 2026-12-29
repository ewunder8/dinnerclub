// What Past dinners shows: a ticket for each dinner, the filters, and the numbers underneath.
// It only takes data and returns words, so tests/past-list.test.mjs can cover it.
import { clubFacts, type Fact, type Names } from "@/lib/club-history";
import type { PastDinner } from "@/lib/past-dinners";
import { scoreText } from "@/lib/ratings";

/** What the address says for one-off dinners, where a club's id would go */
export const ONE_OFFS = "one-offs";

type Club = { id: string; name: string; color: string };
type Input = {
  /** Newest first */
  dinners: PastDinner[];
  clubs: Club[];
  names: Names;
  userId: string;
  /** A club's id, ONE_OFFS, or anything else for all of them */
  club: string | null;
  /** Best first instead of newest first */
  best: boolean;
};

export type Ticket = {
  id: string; href: string; place: string; about: string; color: string;
  /** null when nobody rated it */
  score: string | null;
  rated: string; note: string | null;
};

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const placeName = (d: PastDinner) => d.place?.name ?? d.title ?? "Dinner";
const raters = (d: PastDinner) => d.summary?.rating_count ?? 0;

/** Highest score first, then whichever more people rated. Unrated ones go last */
function bestFirst(dinners: PastDinner[]): PastDinner[] {
  return [...dinners].sort((a, b) => (b.average ?? 0) - (a.average ?? 0) || raters(b) - raters(a));
}

export function pastList({ dinners, clubs, names, userId, club: wanted, best }: Input) {
  const used = clubs.filter((club) => dinners.some((d) => d.clubId === club.id));
  const hasOneOffs = dinners.some((d) => d.clubId === null);
  const choices: { name: string; club: string | null }[] = [
    { name: "All", club: null },
    ...used.map(({ id, name }) => ({ name, club: id })),
    ...(hasOneOffs ? [{ name: "One-offs", club: ONE_OFFS }] : []),
  ];
  const picked = choices.find((choice) => choice.club === wanted)?.club ?? null;
  const shown = picked === null ? dinners : dinners.filter((d) => (d.clubId ?? ONE_OFFS) === picked);
  // With only one of them there's nothing to choose, and it can go by its name
  const only = picked ?? (choices.length === 2 ? choices[1].club : null);
  const onlyClub = used.find((club) => club.id === only);

  const ticket = (d: PastDinner): Ticket => {
    const club = clubs.find(({ id }) => id === d.clubId);
    return {
      id: d.id,
      href: d.clubId ? `/clubs/${d.clubId}/dinners/${d.id}` : `/dinners/${d.id}`,
      place: placeName(d),
      about: [club?.name ?? d.title, d.day].filter(Boolean).join(", "),
      color: club?.color ?? "gold",
      score: d.average === null ? null : scoreText(d.average),
      rated: raters(d) > 0 ? `${raters(d)} rated` : "Not rated",
      note: d.summary?.notes?.[0] ?? null,
    };
  };

  const { left, facts, cuisines } = clubFacts({ dinners: shown, names, userId });
  const top = bestFirst(shown)[0];
  const bestNight: Fact[] = left === 0 && top?.average != null ? [{ strong: placeName(top), rest: "is your best night so far." }] : [];

  return {
    heading: onlyClub ? `${count(shown.length, "dinner")} with ${onlyClub.name}`
      : only === ONE_OFFS ? count(shown.length, "one-off dinner")
      : `${count(shown.length, "dinner")}${used.length > 1 ? `, ${used.length} clubs` : ""}`,
    filters: choices.length > 2 ? choices.map((choice) => ({ ...choice, on: choice.club === picked })) : [],
    picked,
    tickets: (best ? bestFirst(shown) : shown).map(ticket),
    soFar: {
      heading: picked && onlyClub ? `${onlyClub.name} so far` : "So far",
      facts: [...bestNight, ...facts],
      cuisines,
      needMore: left > 0 ? `${left} more ${left === 1 ? "dinner" : "dinners"} and ${onlyClub ? "this club gets its" : "you get your"} own numbers: who shows up, whose picks win and what you eat.` : null,
    },
  };
}
