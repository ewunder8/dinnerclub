// Rules for picking a dinner's night: which nights to offer, what people answered,
// and which one works best. Nights are plain days, "YYYY-MM-DD".
// It only takes data and returns words, so tests/nights.test.mjs can cover it.
import { dateOnlyToTimestamp, formatTargetDay, isoToZonedInput, resolveTimeZone } from "@/lib/timezone";
import { upcomingNights } from "@/lib/dinner-link";

export type NightAnswer = "yes" | "maybe" | "no";
/** Someone's answers by night */
export type NightAnswers = Record<string, NightAnswer>;

export const MAX_NIGHTS = 3;
/** No poll offers more than this, so a longer list in an address isn't real */
const MAX_ANSWERS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

const isAnswer = (value: unknown): value is NightAnswer => value === "yes" || value === "maybe" || value === "no";

function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(dateOnlyToTimestamp(value));
  // February 31 would otherwise turn into March 3
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(dateOnlyToTimestamp(day)) + count * DAY_MS).toISOString().slice(0, 10);
}

/** Today where the dinner is. The server's own day is ahead of ours in the evening. */
export function todayIn(timeZone: string | null | undefined, now: Date = new Date()): string {
  return isoToZonedInput(now.toISOString(), resolveTimeZone(timeZone)).slice(0, 10);
}

/** The next six Fridays and Saturdays, today included */
export function weekendNights(today: string): string[] {
  const nights: string[] = [];
  for (let day = today; nights.length < 6; day = addDays(day, 1)) {
    if ([5, 6].includes(new Date(dateOnlyToTimestamp(day)).getUTCDay())) nights.push(day);
  }
  return nights;
}

/** What's wrong with the nights someone wants to offer, or null if they're fine */
export function nightsProblem(nights: unknown, now: Date): string | null {
  if (!Array.isArray(nights) || nights.length === 0) return "Pick a night first.";
  if (nights.length > MAX_NIGHTS) return "Pick up to three nights.";
  if (!nights.every(isDay)) return "One of those nights isn't a date. Pick them again.";
  if (new Set(nights).size < nights.length) return "You picked the same night twice.";
  if (upcomingNights(nights, now).length < nights.length) return "One of those nights has gone by. Pick another.";
  return null;
}

/** "Friday, Jan 8", or "Fri Jan 8" that never breaks over two lines */
export function formatNight(night: string, length: "long" | "short" = "long"): string {
  const text = formatTargetDay(dateOnlyToTimestamp(night), { weekday: length, month: "short", day: "numeric" });
  return length === "short" ? text.replace(",", "").replaceAll(" ", "\u00a0") : text;
}

/** "A, B or C" */
export function listWith(word: "or" | "and", items: string[]): string {
  if (items.length < 2) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`;
}

/** What a dinner is called until its host names it: "January dinner" */
export function dinnerName(nights: string[]): string {
  const first = [...nights].sort()[0];
  return `${formatTargetDay(dateOnlyToTimestamp(first), { month: "long" })} dinner`;
}

/** "Maybe at Little Harbor or 2 others", or null while nobody has an idea */
export function maybePlaces(names: string[]): string | null {
  if (names.length === 0) return null;
  return `Maybe at ${names.length < 3 ? listWith("or", names) : `${names[0]} or ${names.length - 1} others`}`;
}

/** Hosts count as Yes on every night they offer */
export function inForNights(count: number): string {
  return ["You're in", "You're in for both nights", "You're in for all three"][count - 1] ?? "You're in";
}

// ── Counting answers ──

export type NightResponse = {
  user_id: string; date_id: string | null; available: string; none_of_the_above: boolean | null;
};

/** One night, with the names of who said what */
export type NightRow = { id: string; date: string; past: boolean; yes: string[]; maybe: string[]; no: string[]; waiting: string[] };
export type NightTally = { rows: NightRow[]; answered: number; total: number };

export function tallyNights({ nights, members, responses, today }: {
  nights: { id: string; date: string }[];
  members: { id: string; name: string }[];
  responses: NightResponse[];
  today: string;
}): NightTally {
  const answerFor = (memberId: string, nightId: string) => {
    const theirs = responses.filter((r) => r.user_id === memberId);
    const answer = theirs.find((r) => r.date_id === nightId)?.available;
    if (isAnswer(answer)) return answer;
    return theirs.some((r) => r.none_of_the_above) ? "no" : "waiting";
  };

  const rows = [...nights].sort((a, b) => a.date.localeCompare(b.date)).map(({ id, date }) => {
    const row: NightRow = { id, date, past: date < today, yes: [], maybe: [], no: [], waiting: [] };
    for (const member of members) row[answerFor(member.id, id)].push(member.name);
    return row;
  });

  return {
    rows,
    answered: members.filter((m) => responses.some((r) => r.user_id === m.id)).length,
    total: members.length,
  };
}

/** Yes counts as two and maybe as one. A tie goes to the earlier night, and a night nobody can make never wins. */
export function bestNight(tally: NightTally): string | null {
  const score = (row: NightRow) => (row.past ? 0 : row.yes.length * 2 + row.maybe.length);
  const best = tally.rows.reduce<NightRow | null>((top, row) => (score(row) > (top ? score(top) : 0) ? row : top), null);
  return best?.date ?? null;
}

export function tallyHeading(tally: NightTally): string {
  if (tally.rows.every((row) => row.past)) return "These nights have gone by.";
  if (tally.answered < tally.total) return `${tally.answered} of ${tally.total} have answered`;
  return bestNight(tally) ? "Everyone answered." : "Nobody can make any of these nights.";
}

const namesOf = (names: string[]) => (names.length > 2 ? `${names.length} people` : listWith("and", names));

/** "Maya might. Sam and Jordan can't." */
export function whoCant({ maybe, no, waiting }: Pick<NightRow, "yes" | "maybe" | "no" | "waiting">): string {
  const parts = [
    maybe.length > 0 && `${namesOf(maybe)} might`,
    no.length > 0 && `${namesOf(no)} can't`,
    waiting.length > 0 && `Waiting for ${namesOf(waiting)}`,
  ].filter((part) => part !== false);
  if (parts.length === 0) return "Everyone is free";
  return parts.length === 1 ? parts[0] : `${parts.join(". ")}.`;
}

/** "2 of 4 can" */
export function nightCount({ yes }: Pick<NightRow, "yes">, total: number): string {
  if (total > 1 && yes.length === total) return total === 2 ? "Both can" : `All ${total} can`;
  return `${yes.length} of ${total} can`;
}

// ── One person's answers ──

type OfferedNight = { id: string; date: string };

export function myAnswers(responses: NightResponse[], userId: string, nights: OfferedNight[]): NightAnswers {
  const mine = responses.filter((r) => r.user_id === userId);
  const saidNone = mine.some((r) => r.none_of_the_above);
  const answers: NightAnswers = {};
  for (const { id, date } of nights) {
    const answer = mine.find((r) => r.date_id === id)?.available ?? (saidNone ? "no" : null);
    if (isAnswer(answer)) answers[date] = answer;
  }
  return answers;
}

/** Answers as they're saved, leaving out nights nobody offered and anything that isn't an answer */
export function rowsToSave(answers: unknown, nights: OfferedNight[]): { date_id: string; available: NightAnswer }[] {
  if (!answers || typeof answers !== "object") return [];
  return nights.flatMap(({ id, date }) => {
    const available = (answers as Record<string, unknown>)[date];
    return isAnswer(available) ? [{ date_id: id, available }] : [];
  });
}

export function replyHeading(answers: NightAnswers): string {
  return Object.values(answers).includes("yes") ? "You're in." : "Thanks for telling us.";
}

// ── Answers from someone who isn't in the club yet ──
// They travel in the address while the person signs up, because the confirmation
// email is often opened in another browser.

export function answersToText(answers: NightAnswers): string {
  return Object.keys(answers).sort().map((night) => `${night}-${answers[night]}`).join(".");
}

export function answersFromText(text: string | null | undefined): NightAnswers {
  const answers: NightAnswers = {};
  for (const part of (text ?? "").split(".").slice(0, MAX_ANSWERS)) {
    const night = part.slice(0, 10);
    const answer = part.slice(11);
    if (part[10] === "-" && isDay(night) && isAnswer(answer)) answers[night] = answer;
  }
  return answers;
}
