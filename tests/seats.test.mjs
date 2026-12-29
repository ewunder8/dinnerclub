import test from "node:test";
import assert from "node:assert/strict";
import { offerProblem, seatOffers, seatsLeft } from "../lib/seats.ts";

const now = new Date("2026-12-29T18:00:00Z"); // Tuesday noon in Chicago
const names = { maya: "Maya", theo: "Theo", sam: "Sam", me: "Alex" };
const seat = (o = {}) => ({
  id: "s1", createdBy: "maya", restaurantName: "Copper Lantern", at: "2027-01-17T01:00:00Z", timezone: "America/Chicago",
  seats: 2, note: null, status: "open", requests: [], ...o,
});
const ask = (userId, status = "pending", id = `r-${userId}`) => ({ id, userId, status });
const offers = (seats, userId = "me") => seatOffers({ seats, userId, nameOf: (id) => names[id] ?? "Someone", now });
const one = (o, userId) => offers([seat(o)], userId)[0];

test("an offer says what's left, from whom, and when", () => {
  const offer = one();
  assert.equal(offer.from, "2 seats from Maya");
  assert.equal(offer.when, "Sat, Jan 16 at 7:00 PM");
  assert.equal(offer.mine, false);
  assert.equal(offer.asked, null);
  assert.equal(one({ requests: [ask("theo", "confirmed")] }).from, "1 seat from Maya");
  assert.equal(one({ createdBy: "me" }).from, "2 seats from you");
});

test("asking shows until it's answered, and a no doesn't claim anyone else got it", () => {
  const asked = one({ requests: [ask("me")] });
  assert.equal(asked.asked, "waiting");
  assert.equal(asked.requestId, "r-me");
  assert.equal(one({ requests: [ask("me", "declined")] }).asked, "no");
  assert.equal(one({ requests: [ask("me", "confirmed")] }).asked, "yes");
});

test("only the person offering sees who asked", () => {
  const requests = [ask("theo", "confirmed"), ask("sam"), ask("me", "declined")];
  const mine = one({ requests }, "maya");
  assert.deepEqual(mine.waiting, [{ id: "r-sam", name: "Sam" }]);
  assert.deepEqual(mine.given, ["Theo"]);
  const theirs = one({ requests }, "me");
  assert.deepEqual(theirs.waiting, []);
  assert.deepEqual(theirs.given, []);
});

test("an offer goes once its time has passed", () => {
  assert.deepEqual(offers([seat({ at: "2026-12-29T17:59:00Z" })]), []);
});

test("a closed offer stays only for whoever gave or got a seat", () => {
  const closed = { status: "closed", requests: [ask("theo", "confirmed"), ask("sam", "declined")] };
  assert.equal(offers([seat(closed)]).length, 0);
  assert.equal(offers([seat(closed)], "sam").length, 0);
  assert.equal(one(closed, "theo").asked, "yes");
  assert.deepEqual(one(closed, "maya").given, ["Theo"]);
  assert.equal(one(closed, "maya").open, false);
  assert.equal(offers([seat({ status: "closed" })], "maya").length, 0);
});

test("an offer with no seats left counts as closed, even if closing it failed", () => {
  const full = { seats: 1, requests: [ask("theo", "confirmed"), ask("sam")] };
  assert.equal(offers([seat(full)]).length, 0);
  assert.equal(one(full, "maya").open, false);
  assert.deepEqual(one(full, "maya").waiting, []);
});

test("offers are listed soonest first", () => {
  const later = seat({ id: "later", at: "2027-01-20T01:00:00Z" });
  assert.deepEqual(offers([later, seat()]).map((offer) => offer.id), ["s1", "later"]);
});

test("seats left counts only seats that were given", () => {
  assert.equal(seatsLeft(2, ["confirmed", "pending", "declined"]), 1);
  assert.equal(seatsLeft(1, ["confirmed", "confirmed"]), 0);
});

test("an offer needs a place, a moment still to come, and a sensible number of seats", () => {
  const good = { restaurantName: "Copper Lantern", at: "2027-01-17T01:00:00Z", seats: 2 };
  assert.equal(offerProblem(good, now), null);
  assert.match(offerProblem({ ...good, restaurantName: "  " }, now), /place/);
  assert.match(offerProblem({ ...good, at: "2026-12-29T17:00:00Z" }, now), /gone by/);
  assert.match(offerProblem({ ...good, at: "nonsense" }, now), /night and time/);
  for (const seats of [0, 1.5, 21, "2"]) assert.match(offerProblem({ ...good, seats }, now), /1 to 20/);
});
