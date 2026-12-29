import test from "node:test";
import assert from "node:assert/strict";
import { cleanOneOff } from "../lib/one-off-draft.ts";
import { answerFromText, oneOffCompletePath, oneOffLinkCard } from "../lib/one-off-link.ts";

const now = new Date("2027-01-05T18:00:00Z");
const draft = { name: "  Maya's   birthday ", emoji: "🎂", night: "2027-01-08", time: "19:30", timeZone: "America/New_York", placeId: "r1" };

test("a one-off saves its night as a real moment, in the zone it was made in", () => {
  assert.deepEqual(cleanOneOff(draft, now).dinner, {
    title: "Maya's birthday", emoji: "🎂", target_date: "2027-01-09T00:30:00.000Z", timezone: "America/New_York", winning_restaurant_place_id: "r1",
  });
});

test("the name and emoji can be skipped", () => {
  const { dinner } = cleanOneOff({ ...draft, name: " ", emoji: "<b>" }, now);
  assert.equal(dinner.title, "January dinner");
  assert.equal(dinner.emoji, "🍽️");
  assert.equal(cleanOneOff({ ...draft, name: "x".repeat(90) }, now).dinner.title.length, 60);
});

test("a night, a time and a place can't be", () => {
  assert.match(cleanOneOff({ ...draft, night: "2027-01-04" }, now).error, /night/);
  assert.match(cleanOneOff({ ...draft, time: "" }, now).error, /time/);
  assert.match(cleanOneOff({ ...draft, placeId: "" }, now).error, /place/);
  assert.match(cleanOneOff({}, now).error, /night/);
});

test("an answer given before signing in travels in the address, and nothing else gets through", () => {
  assert.equal(oneOffCompletePath("abc", "going"), "/dinners/join/abc/complete?answer=yes");
  assert.equal(oneOffCompletePath("a/b", "not_going"), "/dinners/join/a%2Fb/complete?answer=no");
  assert.equal(answerFromText("yes"), "going");
  assert.equal(answerFromText("no"), "not_going");
  assert.equal(answerFromText("maybe"), null);
  assert.equal(answerFromText(["yes"]), null);
  assert.equal(answerFromText(undefined), null);
});

const preview = { title: "Maya's birthday", emoji: "🎂", hostName: "Alex", at: "2027-01-09T00:30:00.000Z", timeZone: "America/New_York", place: { name: "Copper Lantern" } };

test("what a one-off's link says in a group chat", () => {
  assert.deepEqual(oneOffLinkCard("ask", preview), {
    title: "Maya's birthday", description: "Friday, Jan 8, 7:30 PM at Copper Lantern. Are you coming?", hosted: "Hosted by Alex",
    when: "Friday, Jan 8", where: "Copper Lantern, 7:30 PM",
  });
});

test("a link that no longer works doesn't give away the night or the place", () => {
  for (const state of ["cancelled", "past", "closed", "expired"]) {
    const card = oneOffLinkCard(state, preview);
    assert.equal(card.when, null);
    assert.equal(card.where, null);
    assert.doesNotMatch(card.description, /Copper|Jan/);
  }
  assert.equal(oneOffLinkCard("ask", { ...preview, hostName: null }).hosted, null);
});
