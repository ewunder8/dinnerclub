import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanRating, ratingResults, scoreText } from "../lib/ratings.ts";

const row = (more) => ({ user_id: "a", overall_score: 4, food_score: null, vibe_score: null, value_score: null, would_return: null, tags: null, note: null, ...more });

test("averages leave out what people skipped", () => {
  const results = ratingResults([
    row({ overall_score: 5, food_score: 5, would_return: true, note: "Get the mussels." }),
    row({ user_id: "b", overall_score: 4, food_score: 4, vibe_score: 3, would_return: true }),
  ]);
  assert.equal(results.average, 4.5);
  assert.deepEqual(results.scores, [{ name: "Food", score: "4.5" }, { name: "Vibe", score: "3" }]);
  assert.equal(results.goBack, "Both would go back.");
  assert.deepEqual(results.notes, [{ userId: "a", note: "Get the mussels." }]);
});

test("who would go back", () => {
  const goBack = (...answers) => ratingResults(answers.map((would_return) => row({ would_return }))).goBack;
  assert.equal(goBack(true, true, true, true), "All 4 would go back.");
  assert.equal(goBack(true, true, true, false), "3 of 4 would go back.");
  assert.equal(goBack(false, false), "Nobody would go back.");
  assert.equal(goBack(true), "1 person would go back.");
  assert.equal(goBack(null, null), null);
  assert.equal(goBack(true, null), "1 person would go back.");
});

test("tags people agree on come first", () => {
  assert.deepEqual(ratingResults([row({ tags: ["Cozy"] }), row({ tags: ["Trendy"] }), row({ tags: ["Trendy"] })]).tags, ["Trendy", "Cozy"]);
});

test("nobody rated", () => {
  assert.equal(ratingResults([]).average, null);
});

test("scores read simply", () => {
  assert.equal(scoreText(4), "4");
  assert.equal(scoreText(4.25), "4.3");
  assert.equal(scoreText(3.6666), "3.7");
});

test("only a real rating is saved", () => {
  assert.equal(cleanRating({ overall: 0 }), null);
  assert.equal(cleanRating({ overall: 6 }), null);
  assert.equal(cleanRating({ overall: 4.5 }), null);
  assert.equal(cleanRating(null), null);
  assert.deepEqual(cleanRating({ overall: 4 }), {
    stars: 4, overall_score: 4, food_score: null, vibe_score: null, value_score: null, would_return: null, tags: null, note: null,
  });
  const full = cleanRating({ overall: 5, food: 9, vibe: 2, value: null, wouldReturn: false, tags: ["Cozy", "Made up"], note: `  ${"x".repeat(600)}` });
  assert.equal(full.food_score, null);
  assert.equal(full.vibe_score, 2);
  assert.equal(full.would_return, false);
  assert.deepEqual(full.tags, ["Cozy"]);
  assert.equal(full.note.length, 500);
});
