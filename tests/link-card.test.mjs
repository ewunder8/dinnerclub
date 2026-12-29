import assert from "node:assert/strict";
import { test } from "node:test";
import { linkCard } from "../lib/link-card.ts";

const preview = {
  clubName: "Ramen Rats", clubEmoji: "🍜", clubCity: "Chicago", clubColor: "tomato", hostName: "Maya",
  nights: ["2027-01-02", "2027-01-09"], lockedNight: null,
  places: [{ id: "r1", name: "Little Harbor", beliUrl: null }], placeDecided: false,
};

test("while nights are open, the card shows them and asks", () => {
  assert.deepEqual(linkCard(false, preview), {
    title: "Dinner with Ramen Rats",
    description: "Maya is planning a dinner. Can you make it?",
    intro: "Maya is planning a dinner",
    // No-break spaces keep each night on one line
    when: "Sat\u00a0Jan\u00a02 or Sat\u00a0Jan\u00a09",
    where: "Maybe at Little Harbor",
  });
});

test("once the night and place are set, it says so", () => {
  const card = linkCard(false, {
    ...preview, nights: [], placeDecided: true, lockedNight: { at: "2027-01-09T12:00:00+00:00", timeZone: "UTC" },
  });
  assert.equal(card.when, "Saturday, Jan 9");
  assert.equal(card.where, "Little Harbor");
  assert.equal(card.description, "Saturday, Jan 9 at Little Harbor.");
});

test("a night without a decided place leaves the place out of the sentence", () => {
  const card = linkCard(false, { ...preview, nights: [], lockedNight: { at: "2027-01-09T12:00:00+00:00", timeZone: "UTC" } });
  assert.equal(card.description, "Saturday, Jan 9. Come help pick the place.");
});

test("nothing decided means no made-up night on the card", () => {
  const card = linkCard(false, { ...preview, nights: [], places: [], hostName: null });
  assert.equal(card.when, null);
  assert.equal(card.where, null);
  assert.equal(card.intro, "You're invited to a dinner");
});

test("a dinner that already happened only invites people to the club", () => {
  const card = linkCard(true, { ...preview, lockedNight: { at: "2026-01-09T12:00:00+00:00", timeZone: "UTC" } });
  assert.deepEqual(card, {
    title: "Join Ramen Rats", description: "Pick a night, vote on a place, and go eat.",
    intro: "You've been invited to join", when: null, where: null,
  });
});
