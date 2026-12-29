// Pure rules for guessing which restaurant a headline is about. When unsure, don't guess: a miss
// costs a little typing, and a wrong one could end up on a wishlist.
import { SUGGESTED_CITIES } from "@/lib/cities";

/** Stories about many places, or about one nobody can eat at any more */
const LIST = /\b(?:best|guides?|where to|mapped|hit list|openings?|most|essential|restaurants|bars|cafes|bakeries|spots|places|patios|pubs)\b/i;
const NUMBERED = /^(?:the )?(?:\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?!.*\b(?:is|opens|brings)\b)/i;
const GONE = /\b(?:clos(?:es|ed|ing|ure)|shutters?|shuttered|shutting|farewell)\b/i;

/** Headlines that start like this talk about a place without naming it first */
const NO_NAME_FIRST = /^(?:an?|this|these|those|there|one of|some|why|how|what|where|when|who|for|in|at|from|with|inside|meet|new|my|our|your|influential|all (?:the|about)|everything)\b/i;

const DID = `(?:${[
  "is", "opens", "reopens", "returns", "brings", "combines", "celebrates", "serves", "gets", "adds", "launches", "debuts", "draws",
  "moves", "expands", "offers", "makes", "turns", "wins", "earns", "puts", "joins", "becomes",
].map((word) => `[${word[0]}${word[0].toUpperCase()}]${word.slice(1)}`).join("|")})`;

// Words that start with a capital or a number, joined by small ones: "Pine & Ash", "Bar de la Rosa"
const WORD = "(?:[\\p{Lu}\\d][\\p{L}\\p{M}\\d'.-]*)";
const NAME = `${WORD}(?:(?: (?:&|and|of|de|la|le|el|the|y|e))* ${WORD}){0,4}?`;

const CITY_NAMES = new Set([...SUGGESTED_CITIES.map((city) => city.toLowerCase()), "nyc", "l.a", "la", "brooklyn", "queens", "manhattan", "the bronx", "tokyo", "paris", "london", "mexico city", "japan", "italy"]);

const isCity = (name: string) => CITY_NAMES.has(name.toLowerCase());

// In the order to try them. "At" comes first: in "Corn Takes Over at Milpa" the place is at the end
const PATTERNS = [
  new RegExp(`\\b(?:[Aa]t|[Aa]bout) (?!the\\b|The\\b)(${NAME})(?='s\\b|[,:]|$)`, "u"),
  new RegExp(`^(?:How|Inside) (${NAME})'s\\b`, "u"),
  new RegExp(`^(${NAME}),.*, ${DID}\\b`, "u"),
  new RegExp(`^(${NAME}) ${DID}\\b`, "u"),
  new RegExp(`^(${NAME})'s\\b`, "u"),
];

/** "Milpa's New Menu" is about Milpa, but "Jake's Place" is a name */
function owner(name: string): string {
  const [, who, what] = name.match(/^(.+?)'s (.+)$/) ?? [];
  return who && (isCity(who) || what.includes(" ")) ? who : name;
}

/** The restaurant a headline seems to name, or null for a list, a closing, or anything unclear */
export function guessPlace(headline: string): string | null {
  const text = headline.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();
  if (LIST.test(text) || NUMBERED.test(text) || GONE.test(text)) return null;

  const found = PATTERNS.map((pattern) => text.match(pattern)?.[1]).find(Boolean);
  const name = found && owner(found);
  return name && !NO_NAME_FIRST.test(name) && !isCity(name) ? name : null;
}

/** Words that don't tell two places apart */
const PLAIN = new Set(["the", "and", "restaurant", "restaurante", "ristorante", "bar", "cafe", "grill", "kitchen", "chicago", "nyc", "new", "york", "los", "angeles"]);
/** One short word can start many names, like King */
const LONG_ENOUGH_ALONE = 7;

const words = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f'\u2018\u2019.]/g, "").toLowerCase().replace(/&/g, " and ").split(/[^\p{L}\d]+/u).filter(Boolean);
const telling = (all: string[]) => all.filter((word) => !PLAIN.has(word));
const startsWith = (long: string[], short: string[]) => short.every((word, i) => long[i] === word);

/** The places Google found that really have the guessed name */
export function matchingPlaces<T extends { name: string }>(guess: string, found: T[]): T[] {
  const wanted = telling(words(guess));
  if (wanted.length === 0) return [];
  return found.filter(({ name }) => {
    const its = telling(words(name));
    if (its.length === 0) return false;
    if (its.join(" ") === wanted.join(" ")) return true;
    const [short, long] = its.length < wanted.length ? [its, wanted] : [wanted, its];
    return (short.length > 1 || short[0].length >= LONG_ENOUGH_ALONE) && startsWith(long, short);
  });
}

export type SaveScreen = "clubs" | "which" | "find";

/** One match: "Is it this place?". Two or three: "Which one is it?". Otherwise the search box. */
export function afterLookup(matches: unknown[]): SaveScreen {
  if (matches.length === 1) return "clubs";
  return matches.length === 2 || matches.length === 3 ? "which" : "find";
}
