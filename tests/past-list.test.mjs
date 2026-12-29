import test from "node:test";
import assert from "node:assert/strict";
import { ONE_OFFS, pastList } from "../lib/past-list.ts";

const clubs = [{ id: "a", name: "Ramen Rats", color: "tomato" }, { id: "b", name: "Friday Table", color: "plum" }];
const dinner = (id, clubId, average, o = {}) => ({
  id, clubId, title: "January dinner", emoji: null, place: { name: `Place ${id}` }, day: "Nov 20", average,
  summary: average === null ? null : { rating_count: 2, notes: ["Get the chowder", "Loud"] },
  cuisine: "Pizza", pickedBy: "maya", going: ["me", "maya"], voters: [], ...o,
});
const show = (dinners, o = {}) => pastList({ dinners, clubs, names: { me: "Alex", maya: "Maya" }, userId: "me", club: null, best: false, ...o });
const four = [dinner("1", "a", 4), dinner("2", "b", null), dinner("3", "a", 4.6), dinner("4", null, 3, { title: "Pat's farewell" })];

test("a ticket has the score, who rated, the club, the date and one note", () => {
  assert.deepEqual(show(four).tickets[0], {
    id: "1", href: "/clubs/a/dinners/1", place: "Place 1", about: "Ramen Rats, Nov 20", color: "tomato", score: "4", rated: "2 rated", note: "Get the chowder",
  });
});

test("nobody rated it, and a dinner with no place", () => {
  const [ticket] = show([dinner("2", "b", null, { place: null })]).tickets;
  assert.equal(ticket.score, null);
  assert.equal(ticket.rated, "Not rated");
  assert.equal(ticket.note, null);
  assert.equal(ticket.place, "January dinner");
});

test("a one-off is gold, has its own name and opens its own page", () => {
  const ticket = show(four).tickets[3];
  assert.equal(ticket.color, "gold");
  assert.equal(ticket.about, "Pat's farewell, Nov 20");
  assert.equal(ticket.href, "/dinners/4");
});

test("filters by club or one-offs, and an unknown club shows everything", () => {
  const ids = (club) => show(four, { club }).tickets.map((t) => t.id).join("");
  assert.equal(ids(null), "1234");
  assert.equal(ids("a"), "13");
  assert.equal(ids(ONE_OFFS), "4");
  assert.equal(ids("someone-elses"), "1234");
  assert.deepEqual(show(four).filters.map((f) => [f.name, f.club, f.on]), [["All", null, true], ["Ramen Rats", "a", false], ["Friday Table", "b", false], ["One-offs", ONE_OFFS, false]]);
  assert.deepEqual(show([dinner("1", "a", 4)]).filters, []);
});

test("best first puts dinners nobody rated last", () => {
  assert.deepEqual(show(four, { best: true }).tickets.map((t) => t.id), ["3", "1", "4", "2"]);
});

test("the heading counts what's shown", () => {
  assert.equal(show(four).heading, "4 dinners, 2 clubs");
  assert.equal(show([dinner("1", "a", 4)]).heading, "1 dinner with Ramen Rats");
  assert.equal(show(four, { club: "a" }).heading, "2 dinners with Ramen Rats");
  assert.equal(show(four, { club: ONE_OFFS }).heading, "1 one-off dinner");
  assert.equal(show([four[3]]).heading, "1 one-off dinner");
});

test("so far starts with the best night, and needs three dinners", () => {
  const { soFar } = show(four);
  assert.equal(soFar.heading, "So far");
  assert.deepEqual(soFar.facts[0], { strong: "Place 3", rest: "is your best night so far." });
  assert.equal(soFar.needMore, null);
  const club = show(four, { club: "a" }).soFar;
  assert.equal(club.heading, "Ramen Rats so far");
  assert.equal(club.needMore, "1 more dinner and this club gets its own numbers: who shows up, whose picks win and what you eat.");
  assert.deepEqual(club.facts, []);
  assert.equal(show([four[3]]).soFar.needMore, "2 more dinners and you get your own numbers: who shows up, whose picks win and what you eat.");
});
