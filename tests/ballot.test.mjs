import test from "node:test";
import assert from "node:assert/strict";
import { leadingPlace, pickHeading, voteLine } from "../lib/ballot.ts";
import { rankOptions } from "../lib/poll.ts";

const ranked = (...counts) => rankOptions(
  counts.map((n, i) => ({ id: `o${i}`, place_id: `p${i}`, votes: Array.from({ length: n }, (_, v) => ({ user_id: `${i}-${v}` })) })), 4
);

test("the leader is chosen for the host, except on a tie or with no votes", () => {
  assert.equal(leadingPlace(ranked(1, 3)), "p1");
  assert.equal(leadingPlace(ranked(2, 2, 1)), null);
  assert.equal(leadingPlace(ranked(0, 0)), null);
  assert.equal(leadingPlace(ranked(0)), null);
  assert.equal(leadingPlace([]), null);
});

test("what the host reads before picking", () => {
  assert.equal(pickHeading(ranked(2, 2), 4, 4), "It's a tie. Your call.");
  assert.equal(pickHeading(ranked(3, 1), 4, 4), "Everyone voted.");
  assert.equal(pickHeading(ranked(2, 1), 3, 4), "3 of 4 have voted");
  assert.equal(pickHeading(ranked(0, 0), 0, 4), "Nobody has voted yet.");
});

test("a vote only says it's saved once it is", () => {
  assert.equal(voteLine("Corner Slice", true), "Saving your vote…");
  assert.equal(voteLine("Corner Slice", false), "Your vote for Corner Slice is saved");
  assert.equal(voteLine(null, false), null);
  assert.equal(voteLine(null, true), null);
});
