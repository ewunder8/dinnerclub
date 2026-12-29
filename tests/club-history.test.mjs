import test from "node:test";
import assert from "node:assert/strict";
import { clubFacts, lately, whoCame } from "../lib/club-history.ts";

const now = new Date("2026-12-29T18:00:00Z");
const names = { me: "Alex", maya: "Maya", jordan: "Jordan", sam: "Sam", theo: "Theo" };
const dinner = (id, o = {}) => ({
  id, average: 4.5, cuisine: "Pizza", pickedBy: "jordan", going: ["me", "maya"], voters: ["me", "maya"], ...o,
});
const facts = (dinners, userId = "me") => clubFacts({ dinners, names, userId });
const say = (dinners, userId) => facts(dinners, userId).facts.map((f) => `${f.strong} ${f.rest}`);
const three = (o1 = {}, o2 = {}, o3 = {}) => [dinner("1", o1), dinner("2", o2), dinner("3", o3)];

test("before three dinners it says how many are left", () => {
  assert.deepEqual(facts([]), { left: 3, facts: [], cuisines: [] });
  assert.equal(facts([dinner("1")]).left, 2);
  assert.equal(facts(three()).left, 0);
});

test("says who comes, whose picks win, who votes, and the average", () => {
  assert.deepEqual(say(three({ going: ["maya"], voters: ["maya"] }, { pickedBy: "sam" })), [
    "Maya has never missed one: 3 of 3 dinners.",
    "Jordan has the best taste. 2 of the 3 places were theirs.",
    "Maya votes most: 3 of 3 dinners.",
    "4.5 is your average rating.",
  ]);
});

test("speaks to you as you", () => {
  const lines = say(three({ pickedBy: "me", going: ["me"], voters: ["me"] }, { pickedBy: "me" }));
  assert.equal(lines[0], "You have never missed one: 3 of 3 dinners.");
  assert.equal(lines[1], "You have the best taste. 2 of the 3 places were yours.");
  assert.equal(lines[2], "You vote most: 3 of 3 dinners.");
});

test("someone who missed one comes most, and a tie names everyone in it", () => {
  assert.equal(say(three({ going: ["sam"] }, { going: ["maya", "me"] }, { going: ["maya"] }))[0], "Maya comes most: 2 of 3 dinners.");
  assert.equal(say(three())[0], "You and Maya have never missed one: 3 of 3 dinners.");
  assert.equal(say(three({ going: ["maya", "sam"] }, { going: ["maya", "sam"] }, { going: [] }))[0], "Maya and Sam come most: 2 of 3 dinners.");
});

test("a crowd that's all tied isn't a fact", () => {
  const everyone = ["me", "maya", "jordan", "sam"];
  const lines = say(three({ going: everyone, voters: everyone }, { going: everyone, voters: everyone }, { going: everyone, voters: everyone }));
  assert.ok(!lines.some((line) => /missed|comes? most|votes? most/.test(line)));
});

test("one win each doesn't make anyone's taste the best", () => {
  assert.ok(!say(three({ pickedBy: "me" }, { pickedBy: "sam" })).some((line) => line.includes("taste")));
});

test("two people can share the best taste", () => {
  const lines = say([...three({ pickedBy: "maya" }, { pickedBy: "maya" }, { pickedBy: "sam" }), dinner("4", { pickedBy: "sam" })]);
  assert.ok(lines.includes("Maya and Sam have the best taste, with 2 winning picks each."));
});

test("people who left aren't named, and missing answers don't break it", () => {
  const lines = say(three({ going: ["gone"], pickedBy: "gone", voters: [] }, { going: ["gone"], pickedBy: null, voters: [] }, { going: ["gone", "maya"], pickedBy: null, voters: [], average: null }));
  assert.equal(lines[0], "Maya comes most: 1 of 3 dinners.");
  assert.ok(!lines.join().includes("undefined"));
  assert.ok(!say(three({ average: null }, { average: null }, { average: null })).some((line) => line.includes("rating")));
});

test("what you eat, most often first", () => {
  assert.deepEqual(facts(three({ cuisine: "Tacos" }, {}, {})).cuisines, [{ name: "Pizza", count: 2 }, { name: "Tacos", count: 1 }]);
  assert.deepEqual(facts(three({ cuisine: null }, { cuisine: null }, { cuisine: null })).cuisines, []);
});

test("who came, with you first", () => {
  assert.equal(whoCame(["me", "maya", "sam", "theo"], names, "me"), "You, Maya and 2 others");
  assert.equal(whoCame(["maya", "me"], names, "me"), "You and Maya");
  assert.equal(whoCame(["me"], names, "me"), "Just you");
  assert.equal(whoCame(["maya", "sam", "theo"], names, "me"), "Maya, Sam and Theo");
  assert.equal(whoCame(["maya", "sam", "gone"], names, "me"), "Maya, Sam and 1 other");
  assert.equal(whoCame([], names, "me"), null);
});

test("lately is the last three things, with when they really happened", () => {
  const events = lately({
    now,
    joined: [{ name: "Theo", at: "2026-12-23T18:00:00Z" }, { name: "Maya", at: "2026-06-01T18:00:00Z" }],
    planned: [{ name: "Sam", at: "2026-12-28T18:00:00Z" }],
    eaten: [{ place: "Casa Nopal", at: "2026-11-21T01:30:00Z" }, { place: "Too late", at: "2026-10-01T01:30:00Z" }],
    saved: [],
  });
  assert.deepEqual(events, [
    { what: "Sam started planning a dinner", when: "yesterday" },
    { what: "Theo joined", when: "6 days ago" },
    { what: "Dinner at Casa Nopal", when: "6 weeks ago" },
  ]);
});

test("lately mentions saved places and leaves out what hasn't happened yet", () => {
  const events = lately({
    now, joined: [], planned: [], saved: [{ name: "You", place: "Blue Door", at: "2026-12-29T15:00:00Z" }],
    eaten: [{ place: "Tomorrow", at: "2026-12-31T01:30:00Z" }],
  });
  assert.deepEqual(events, [{ what: "You saved Blue Door", when: "today" }]);
});
