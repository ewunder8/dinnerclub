import test from "node:test";
import assert from "node:assert/strict";
import { CLUB_IDEAS, cleanClubDetails, isClubName } from "../lib/club-details.ts";
import { FOOD_EMOJIS } from "../lib/emojis.ts";
import { CLUB_COLORS } from "../lib/club-colors.ts";

const good = { name: "Ramen Rats", emoji: "🍜", city: "Chicago", color: "tomato" };

test("a club needs only a name", () => {
  assert.deepEqual(cleanClubDetails({ ...good, name: "  Ramen   Rats " }).club, good);
  assert.deepEqual(cleanClubDetails({ ...good, city: "  " }).club.city, null);
  assert.match(cleanClubDetails({ ...good, name: "   " }).error, /name/i);
  assert.match(cleanClubDetails({ ...good, name: "x".repeat(41) }).error, /40/);
  assert.equal(cleanClubDetails({ ...good, name: "x".repeat(40) }).club.name.length, 40);
});

test("anything the screen can't send falls back to something safe", () => {
  assert.equal(cleanClubDetails({ ...good, emoji: "<b>" }).club.emoji, "🍜");
  assert.equal(cleanClubDetails({ ...good, color: "toString" }).club.color, "gold");
  assert.equal(cleanClubDetails({ ...good, city: "x".repeat(80) }).club.city.length, 50);
  assert.ok(cleanClubDetails({}).error);
  assert.ok(cleanClubDetails({ ...good, name: 7 }).error);
});

test("every borrowed name uses an emoji and color the app has", () => {
  for (const idea of CLUB_IDEAS) {
    assert.ok(FOOD_EMOJIS.includes(idea.emoji), idea.name);
    assert.ok(Object.hasOwn(CLUB_COLORS, idea.color), idea.name);
  }
});

test("an emoji the club already has survives, even if it isn't one we offer", () => {
  assert.equal(cleanClubDetails({ ...good, emoji: "🦑" }, "🦑").club.emoji, "🦑");
  assert.equal(cleanClubDetails({ ...good, emoji: "<b>" }, "🦑").club.emoji, "🦑");
});

test("deleting a club takes its name, give or take spaces and capitals", () => {
  assert.equal(isClubName(" ramen  rats ", "Ramen Rats"), true);
  assert.equal(isClubName("Ramen", "Ramen Rats"), false);
  assert.equal(isClubName("", ""), false);
  assert.equal(isClubName(undefined, "Ramen Rats"), false);
});
