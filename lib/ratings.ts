// What a dinner's ratings add up to, and what may be saved as one.
import { RATING_TAGS } from "@/lib/countdown";
import type { DinnerRating } from "@/lib/supabase/database.types";

export const RATING_NOTE_LENGTH = 500;

/** "4.5", or "4" when it's even */
export function scoreText(score: number): string {
  return score.toFixed(1).replace(/\.0$/, "");
}

type RatingRow = Pick<DinnerRating, "user_id" | "overall_score" | "food_score" | "vibe_score" | "value_score" | "would_return" | "tags" | "note">;

export type RatingResults = {
  /** null when nobody has rated */
  average: number | null;
  scores: { name: string; score: string }[];
  goBack: string | null;
  tags: string[];
  notes: { userId: string; note: string }[];
};

const averageOf = (scores: (number | null)[]): number | null => {
  const given = scores.filter((score) => score !== null);
  return given.length > 0 ? given.reduce((sum, score) => sum + score, 0) / given.length : null;
};

function goBackLine(answers: boolean[]): string | null {
  const yes = answers.filter(Boolean).length;
  if (answers.length === 0) return null;
  if (yes === 0) return "Nobody would go back.";
  if (yes < answers.length) return `${yes} of ${answers.length} would go back.`;
  return `${yes === 1 ? "1 person" : yes === 2 ? "Both" : `All ${yes}`} would go back.`;
}

export function ratingResults(rows: RatingRow[]): RatingResults {
  const tagCounts = new Map<string, number>();
  for (const tag of rows.flatMap((row) => row.tags ?? [])) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);

  return {
    average: averageOf(rows.map((row) => row.overall_score)),
    scores: ([["Food", "food_score"], ["Vibe", "vibe_score"], ["Value", "value_score"]] as const).flatMap(([name, column]) => {
      const score = averageOf(rows.map((row) => row[column]));
      return score === null ? [] : [{ name, score: scoreText(score) }];
    }),
    goBack: goBackLine(rows.flatMap((row) => row.would_return ?? [])),
    tags: [...tagCounts].sort((a, b) => b[1] - a[1]).map(([tag]) => tag),
    notes: rows.flatMap((row) => (row.note ? [{ userId: row.user_id, note: row.note }] : [])),
  };
}

/** What the rating screen sends. Only the overall stars are needed */
export type RatingAnswers = {
  overall: number;
  food?: number | null;
  vibe?: number | null;
  value?: number | null;
  wouldReturn?: boolean | null;
  tags?: string[];
  note?: string;
};

const stars = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;

/** The columns to save, or null when there's no overall rating */
export function cleanRating(answers: RatingAnswers | null | undefined) {
  const overall = stars(answers?.overall);
  if (!answers || !overall) return null;
  const tags = Array.isArray(answers.tags) ? RATING_TAGS.filter((tag) => answers.tags!.includes(tag)) : [];
  return {
    // An older column that can't be empty. It's always the same as the overall score
    stars: overall,
    overall_score: overall,
    food_score: stars(answers.food),
    vibe_score: stars(answers.vibe),
    value_score: stars(answers.value),
    would_return: typeof answers.wouldReturn === "boolean" ? answers.wouldReturn : null,
    tags: tags.length > 0 ? tags : null,
    note: String(answers.note ?? "").trim().slice(0, RATING_NOTE_LENGTH) || null,
  };
}
