import test from "node:test";
import assert from "node:assert/strict";
import { buildDashboard, clubDinners, countedVoters, hasAnsweredNights } from "../lib/dashboard.ts";

const now = new Date("2026-12-29T18:00:00Z"); // Tuesday noon in Chicago
const day = (d) => `${d}T12:00:00.000Z`;
const ramen = { id: "ramen", name: "Ramen Rats", emoji: "🍜", color: "tomato", lastDinner: null };
const pizza = { id: "pizza", name: "Pizza Club", emoji: "🍕", color: "gold", lastDinner: null };

const dinner = (o = {}) => ({
  id: "d1", clubId: "ramen", title: null, emoji: null, status: "polling", stage: "winner",
  targetDate: day("2027-01-08"), reservationAt: null, timezone: "America/Chicago",
  placeName: "Little Harbor", hostName: "Maya", isHost: false, myAnswer: "going", going: [],
  nights: [], nightsOpen: false, answeredNights: true, stillToAnswer: 0,
  placeCount: 1, voteOpen: false, voted: true, stillToVote: 0,
  peopleBooking: 0, ratingsOpenUntil: null, rated: false, ...o,
});
const picking = (o = {}) => dinner({
  stage: "date_voting", targetDate: null, placeName: null, myAnswer: null, nightsOpen: true,
  nights: ["2027-01-15", "2027-01-16", "2027-01-22"], answeredNights: false, stillToAnswer: 2, ...o,
});
const voting = (o = {}) => dinner({
  stage: "restaurant_voting", placeName: null, myAnswer: null, voteOpen: true, voted: false, stillToVote: 2, ...o,
});
const booked = (o = {}) => dinner({ status: "confirmed", reservationAt: "2027-01-09T01:30:00Z", ...o });
const oneOff = (o = {}) => dinner({
  id: "one", clubId: null, title: "Maya's birthday", emoji: "🎂", stage: "restaurant_voting", placeName: null,
  targetDate: "2027-01-24T01:00:00Z", placeCount: 0, ...o,
});
const seat = (o = {}) => ({ id: "s1", clubId: "ramen", restaurantName: "Blue Door", at: "2027-01-03T01:00:00Z", timezone: "America/Chicago", ...o });
const invite = (o = {}) => ({ id: "i1", clubName: "Sushi Saturday", clubEmoji: "🍣", clubColor: "plum", invitedBy: "Jordan", ...o });

const build = (o = {}) => buildDashboard({ now, clubs: [ramen, pizza], dinners: [], seats: [], invites: [], ...o });
const titles = (o) => build(o).tasks.map((t) => t.title);

// ── The big card ──

test("the card shows a booked dinner", () => {
  const { card } = build({ dinners: [booked({ going: ["Theo", "Sam"] })] });
  assert.equal(card.kind, "next");
  assert.equal(card.opener, "Your next dinner is in 10 days");
  assert.equal(card.name, "Ramen Rats");
  assert.equal(card.sub, "Hosted by Maya");
  assert.equal(card.when, "Friday, Jan 8");
  assert.equal(card.where, "Little Harbor, 7:30 PM");
  assert.equal(card.asks, false);
  assert.deepEqual(card.going, ["Theo", "Sam"]);
});

test("the card says when no table is booked, or the place is still being voted on", () => {
  assert.equal(build({ dinners: [dinner()] }).card.where, "Little Harbor. No table booked yet.");
  assert.equal(build({ dinners: [voting()] }).card.where, "Place: still voting");
});

test("the card asks if you're coming only once there's a place", () => {
  assert.equal(build({ dinners: [dinner({ myAnswer: null })] }).card.asks, true);
  assert.equal(build({ dinners: [dinner({ myAnswer: "maybe" })] }).card.asks, true);
  assert.equal(build({ dinners: [voting()] }).card.asks, false);
});

test("the card counts today and tomorrow in words", () => {
  assert.equal(build({ dinners: [dinner({ targetDate: day("2026-12-29") })] }).card.opener, "Your next dinner is today");
  assert.equal(build({ dinners: [dinner({ targetDate: day("2026-12-30") })] }).card.opener, "Your next dinner is tomorrow");
});

test("the soonest dinner wins, whether it's a club dinner, a one-off or a seat", () => {
  const all = { dinners: [dinner(), oneOff()], seats: [seat()] };
  assert.equal(build(all).card.sub, "You have a seat");
  assert.equal(build({ ...all, seats: [] }).card.name, "Ramen Rats");
  const party = build({ dinners: [oneOff({ targetDate: "2027-01-02T01:30:00Z", placeName: "Nonna" }), dinner()] }).card;
  assert.equal(party.name, "Maya's birthday");
  assert.equal(party.color, "gold");
  assert.equal(party.when, "Friday, Jan 1");
  assert.equal(party.where, "Nonna, 7:30 PM");
});

test("a dinner you said no to isn't your next dinner", () => {
  const { card, upcoming } = build({ dinners: [dinner({ myAnswer: "not_going" }), booked({ id: "d2", clubId: "pizza", reservationAt: "2027-02-01T01:00:00Z" })] });
  assert.equal(card.name, "Pizza Club");
  assert.equal(upcoming[0].line, "Fri, Jan 8. You can't make it.");
});

test("a club night stays until the day is over in its own time zone", () => {
  // 1am in Chicago on Dec 30 is still 11pm on Dec 29 in Los Angeles
  const late = new Date("2026-12-30T07:00:00Z");
  const kind = (timezone) => build({ now: late, dinners: [dinner({ targetDate: day("2026-12-29"), timezone })] }).card.kind;
  assert.equal(kind("America/Los_Angeles"), "next");
  assert.equal(kind("America/Chicago"), "plan");
});

test("with no night set, the card shows the dinner still picking one", () => {
  const { card } = build({ dinners: [picking()] });
  assert.equal(card.kind, "picking");
  assert.equal(card.when.replaceAll("\u00a0", " "), "Fri Jan 15, Sat Jan 16 or Fri Jan 22");
  assert.equal(card.where, null);
});

test("with nothing planned, the card offers the club that has waited longest", () => {
  const clubs = [{ ...ramen, lastDinner: "2026-12-10T01:00:00Z" }, { ...pizza, lastDinner: "2026-11-15T01:00:00Z" }];
  const { card } = build({ clubs });
  assert.equal(card.kind, "plan");
  assert.equal(card.clubId, "pizza");
  assert.equal(card.sub, "Last dinner 6 weeks ago");
});

test("the card doesn't offer to plan for a club that already has a dinner going", () => {
  assert.equal(build({ dinners: [dinner({ myAnswer: "not_going" })] }).card.clubId, "pizza");
  assert.equal(build({ clubs: [ramen], dinners: [dinner({ myAnswer: "not_going" })] }).card, null);
});

test("someone brand new is welcomed, and still sees their invite", () => {
  const { card, tasks } = build({ clubs: [], invites: [invite()] });
  assert.equal(card.kind, "welcome");
  assert.deepEqual([tasks[0].title, tasks[0].sub, tasks[0].action], ["Join Sushi Saturday", "Jordan invited you", "Join"]);
});

// ── Waiting on you ──

test("asks for your nights until you've answered them", () => {
  const { tasks } = build({ dinners: [picking()] });
  assert.deepEqual([tasks[0].title, tasks[0].sub], ["Pick your nights", "Ramen Rats, 3 choices"]);
  assert.deepEqual(titles({ dinners: [picking({ answeredNights: true })] }), []);
});

test("asks if you're coming, except for the dinner on the card", () => {
  const first = booked({ id: "d0", reservationAt: "2027-01-02T01:30:00Z" });
  assert.deepEqual(titles({ dinners: [first, dinner({ myAnswer: null })] }), ["Are you coming?"]);
  assert.deepEqual(titles({ dinners: [dinner({ myAnswer: null })] }), []);
});

test("asks for a vote only when there's something to vote on", () => {
  assert.deepEqual(titles({ dinners: [voting()] }), ["Vote on a place"]);
  assert.deepEqual(titles({ dinners: [voting({ placeCount: 0 })] }), []);
  assert.deepEqual(titles({ dinners: [voting({ voted: true })] }), []);
  assert.deepEqual(titles({ dinners: [voting({ voteOpen: false })] }), []);
});

test("asks for a rating while it's open, unless you weren't there", () => {
  const done = (o) => ({ dinners: [dinner({ status: "completed", ratingsOpenUntil: "2026-12-30T20:00:00Z", targetDate: day("2026-12-23"), ...o })] });
  const { tasks } = build(done());
  assert.deepEqual([tasks[0].title, tasks[0].sub], ["Rate Little Harbor", "Ramen Rats, until tomorrow"]);
  assert.deepEqual(titles(done({ rated: true })), []);
  assert.deepEqual(titles(done({ myAnswer: "not_going" })), []);
  assert.deepEqual(titles(done({ ratingsOpenUntil: "2026-12-29T17:00:00Z" })), []);
});

test("hosts get the next step once everyone has answered", () => {
  const host = { isHost: true };
  assert.deepEqual(titles({ dinners: [picking({ ...host, answeredNights: true, stillToAnswer: 0 })] }), ["Lock in the night"]);
  assert.deepEqual(titles({ dinners: [picking({ ...host, answeredNights: true })] }), []);
  assert.deepEqual(titles({ dinners: [voting({ ...host, voted: true, stillToVote: 0 })] }), ["Pick the winner"]);
  assert.deepEqual(titles({ dinners: [voting({ ...host, voted: true })] }), []);
  assert.deepEqual(titles({ dinners: [voting({ ...host, voteOpen: false })] }), ["Pick the winner"]);
  assert.deepEqual(titles({ dinners: [dinner(host)] }), ["Book the table"]);
  assert.deepEqual(titles({ dinners: [dinner({ ...host, peopleBooking: 1 })] }), []);
  assert.deepEqual(titles({ dinners: [dinner({ ...host, status: "waitlisted" })] }), []);
  assert.deepEqual(titles({ dinners: [booked(host)] }), []);
});

test("members never get the host's jobs", () => {
  assert.deepEqual(titles({ dinners: [
    picking({ id: "a", answeredNights: true, stillToAnswer: 0 }), voting({ id: "b", voted: true, stillToVote: 0 }),
    dinner({ id: "c" }), booked({ id: "e", reservationAt: "2026-12-26T01:30:00Z" }),
  ] }), []);
});

test("your own answer comes before the host's job, one row per dinner", () => {
  assert.deepEqual(titles({ dinners: [picking({ isHost: true, stillToAnswer: 0 })] }), ["Pick your nights"]);
});

test("hosts are asked to finish a dinner that has passed, for 14 days", () => {
  const past = (at, o) => titles({ dinners: [booked({ isHost: true, reservationAt: at, ...o })] });
  assert.deepEqual(past("2026-12-26T01:30:00Z"), ["Finish up Friday's dinner"]);
  assert.deepEqual(past("2026-12-16T01:30:00Z"), ["Finish up the Dec 15 dinner"]);
  assert.deepEqual(past("2026-12-14T01:30:00Z"), []);
  assert.deepEqual(past("2026-12-26T01:30:00Z", { status: "completed" }), []);
  assert.deepEqual(titles({ dinners: [oneOff({ isHost: true, targetDate: "2026-12-26T01:30:00Z" })] }), ["Finish up Friday's dinner"]);
});

test("rows stop once the night has passed", () => {
  const targetDate = day("2026-12-27");
  assert.deepEqual(titles({ dinners: [voting({ targetDate }), dinner({ id: "x", isHost: true, targetDate, myAnswer: null })] }), []);
  assert.deepEqual(titles({ dinners: [picking({ nights: ["2026-12-26", "2026-12-27"] })] }), []);
});

test("one-offs never ask for club things", () => {
  assert.deepEqual(titles({ dinners: [oneOff({ isHost: true, voteOpen: true, voted: false, placeCount: 2 }), oneOff({ id: "two", isHost: true, stage: "winner", placeName: "Nonna" })] }), []);
});

test("rows go invites first, then the soonest dinner, then finishing up and ratings", () => {
  assert.deepEqual(titles({
    invites: [invite()],
    dinners: [
      dinner({ id: "r", status: "completed", ratingsOpenUntil: "2027-01-02T20:00:00Z", placeName: "Nonna Bruna" }),
      booked({ id: "f", isHost: true, reservationAt: "2026-12-26T01:30:00Z" }),
      picking({ id: "p" }),
      voting({ id: "v" }),
    ],
  }), ["Join Sushi Saturday", "Vote on a place", "Pick your nights", "Finish up Friday's dinner", "Rate Nonna Bruna"]);
});

// ── Also coming up ──

const line = (d) => build({ dinners: [booked({ id: "first", reservationAt: "2026-12-31T01:30:00Z" }), d] }).upcoming[0]?.line;

test("each dinner says where it stands", () => {
  assert.equal(line(picking({ answeredNights: true })), "Picking a night. 2 people still to answer.");
  assert.equal(line(picking({ answeredNights: true, stillToAnswer: 1 })), "Picking a night. 1 person still to answer.");
  assert.equal(line(picking({ answeredNights: true, stillToAnswer: 0 })), "Picking a night. Everyone has answered.");
  assert.equal(line(voting({ voted: true })), "Fri, Jan 8. Voting on a place.");
  assert.equal(line(dinner()), "Fri, Jan 8. No table booked yet.");
  assert.equal(line(dinner({ peopleBooking: 2 })), "Fri, Jan 8. 2 people trying to book.");
  assert.equal(line(dinner({ peopleBooking: 1 })), "Fri, Jan 8. 1 person trying to book.");
  assert.equal(line(dinner({ status: "waitlisted" })), "Fri, Jan 8. On a waitlist.");
  assert.equal(line(booked()), "Fri, Jan 8, 7:30 PM. Table booked.");
  assert.equal(line(oneOff()), "Sat, Jan 23, 7:00 PM. RSVPs are open.");
  assert.equal(line(oneOff({ status: "confirmed" })), "Sat, Jan 23, 7:00 PM. The guest list is set.");
});

test("a dinner on the card or waiting on you isn't repeated", () => {
  assert.deepEqual(build({ dinners: [dinner(), voting({ id: "v", targetDate: day("2027-01-20") })] }).upcoming, []);
});

test("a dinner that never got a table leaves three days after its night", () => {
  const shown = (o) => build({ dinners: [dinner(o)] }).upcoming.length;
  assert.equal(shown({ targetDate: day("2026-12-26") }), 1);
  assert.equal(shown({ targetDate: day("2026-12-25") }), 0);
  const offered = (nights) => build({ dinners: [picking({ nights })] }).upcoming.length;
  assert.equal(offered(["2026-12-20", "2026-12-26"]), 1);
  assert.equal(offered(["2026-12-20", "2026-12-25"]), 0);
});

test("cancelled and finished dinners don't show", () => {
  const r = build({ dinners: [dinner({ status: "cancelled" }), dinner({ id: "x", status: "completed" })] });
  assert.deepEqual([r.card.kind, r.tasks, r.upcoming], ["plan", [], []]);
});

test("a seat that isn't on the card is still listed", () => {
  const { upcoming } = build({ dinners: [booked({ reservationAt: "2026-12-31T01:30:00Z" })], seats: [seat()] });
  assert.deepEqual([upcoming[0].title, upcoming[0].line], ["Blue Door", "Sat, Jan 2, 7:00 PM. You have a seat."]);
});

// ── Your clubs ──

test("each club has one line", () => {
  const lines = (o) => build(o).clubs.map((c) => c.line);
  assert.deepEqual(lines({ dinners: [picking({ clubId: "pizza" }), dinner()] }), ["Fri, Jan 8", "Picking a night"]);
  assert.deepEqual(lines({ clubs: [{ ...ramen, lastDinner: "2026-11-15T01:00:00Z" }, pizza] }), ["Last dinner 6 weeks ago", "Nothing planned"]);
  assert.deepEqual(lines({ clubs: [{ ...ramen, lastDinner: "2026-12-28T01:00:00Z" }, { ...pizza, lastDinner: "2026-08-15T01:00:00Z" }] }), ["Last dinner 2 days ago", "Last dinner 5 months ago"]);
});

test("nights are answered once every night has an answer, or none work", () => {
  const yes = (date_id) => ({ date_id, none_of_the_above: false });
  assert.equal(hasAnsweredNights([yes("a"), yes("b")], ["a", "b"]), true);
  assert.equal(hasAnsweredNights([yes("a")], ["a", "b"]), false);
  assert.equal(hasAnsweredNights([{ date_id: null, none_of_the_above: true }], ["a", "b"]), true);
  assert.equal(hasAnsweredNights([], ["a"]), false);
});

test("a vote for a place that was taken off the list doesn't count", () => {
  const votes = [{ user_id: "maya", option_id: "kept" }, { user_id: "theo", option_id: "removed" }];
  assert.deepEqual([...countedVoters(votes, [{ id: "kept" }])], ["maya"]);
});

// ── The club's own page ──

const inClub = (dinners) => clubDinners({ now, club: ramen, dinners });

test("the club's card is its next dinner, whatever you answered", () => {
  const { card, works } = inClub([dinner({ id: "later", targetDate: day("2027-01-20") }), booked({ id: "next", myAnswer: "not_going", going: ["Theo", "Sam"] })]);
  assert.equal(card.id, "next");
  assert.equal(card.when, "Friday, Jan 8");
  assert.equal(card.where, "Little Harbor, 7:30 PM");
  assert.deepEqual(card.going, ["Theo", "Sam"]);
  assert.equal(card.href, "/clubs/ramen/dinners/next");
  assert.deepEqual(works.map((w) => w.id), ["later"]);
});

test("without a night there's nothing on the club's card, and the dinner is in the works", () => {
  const { card, works } = inClub([picking({ title: "February dinner" })]);
  assert.equal(card, null);
  assert.deepEqual(works, [{ id: "d1", title: "February dinner", line: "Picking a night. 2 people still to answer.", action: "Answer", href: "/clubs/ramen/dinners/d1" }]);
});

test("a dinner in the works says the same as the dashboard", () => {
  const dinners = [booked({ id: "soon" }), voting({ id: "vote", targetDate: day("2027-01-20") }), dinner({ id: "book", isHost: true, targetDate: day("2027-01-22") })];
  const { works } = inClub(dinners);
  assert.deepEqual(works.map((w) => [w.line, w.action]), [
    ["Wed, Jan 20. Voting on a place.", "Vote"],
    ["Fri, Jan 22. No table booked yet.", "Book"],
  ]);
  const actions = build({ dinners }).tasks.map((t) => t.action);
  assert.deepEqual(actions, ["Vote", "Book"]);
});

test("a night that has passed stays in the works until someone finishes it", () => {
  const passed = (o) => inClub([booked({ reservationAt: "2026-11-21T01:30:00Z", targetDate: day("2026-11-20"), ...o })]).works[0];
  assert.equal(passed({ isHost: true }).line, "Friday, Nov 20 has passed.");
  assert.equal(passed({ isHost: true }).action, "Finish up");
  assert.equal(passed({}).action, null);
  assert.equal(passed({ isHost: true, placeName: null }).action, null);
});

test("nights that all went by without a pick say so", () => {
  const { works } = inClub([picking({ nights: ["2026-12-11", "2026-12-12"] })]);
  assert.equal(works[0].line, "The nights you were picking from have passed.");
  assert.equal(works[0].action, null);
});

test("finished, cancelled and other clubs' dinners aren't in the works", () => {
  const { card, works } = inClub([dinner({ status: "completed" }), dinner({ status: "cancelled" }), dinner({ clubId: "pizza" })]);
  assert.equal(card, null);
  assert.deepEqual(works, []);
});

test("the club's card says when you haven't answered", () => {
  assert.equal(inClub([dinner({ myAnswer: null })]).card.asks, true);
  assert.equal(inClub([voting()]).card.asks, false);
  assert.equal(inClub([dinner()]).card.asks, false);
});
