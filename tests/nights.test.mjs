import test from "node:test";
import assert from "node:assert/strict";
import {
  answersFromText, answersToText, bestNight, dinnerName, formatNight, inForNights, listWith,
  maybePlaces, myAnswers, nightCount, nightsProblem, replyHeading, rowsToSave,
  tallyHeading, tallyNights, todayIn, weekendNights, whoCant,
} from "../lib/nights.ts";

const members = [
  { id: "a", name: "Alex" }, { id: "m", name: "Maya" }, { id: "j", name: "Jordan" }, { id: "s", name: "Sam" },
];
const nights = [{ id: "n9", date: "2027-01-09" }, { id: "n8", date: "2027-01-08" }];
const said = (user_id, date_id, available) => ({ user_id, date_id, available, none_of_the_above: false });
const none = (user_id) => ({ user_id, date_id: null, available: "no", none_of_the_above: true });
const today = "2027-01-01";

test("the quick choices are the next six Fridays and Saturdays, today included", () => {
  assert.deepEqual(weekendNights("2027-01-01"), ["2027-01-01", "2027-01-02", "2027-01-08", "2027-01-09", "2027-01-15", "2027-01-16"]);
  assert.deepEqual(weekendNights("2027-01-02")[0], "2027-01-02");
  assert.deepEqual(weekendNights("2027-01-03")[0], "2027-01-08");
  assert.deepEqual(weekendNights("2026-12-29").slice(0, 2), ["2027-01-01", "2027-01-02"]);
});

test("a dinner needs one to three different nights that haven't gone by", () => {
  const now = new Date("2027-01-02T03:00:00Z");
  assert.equal(nightsProblem(["2027-01-08"], now), null);
  assert.equal(nightsProblem(["2027-01-08", "2027-01-09", "2027-01-15"], now), null);
  // Still Friday evening in Chicago, though it's Saturday in UTC
  assert.equal(nightsProblem(["2027-01-01"], now), null);
  assert.match(nightsProblem([], now), /Pick a night/);
  assert.match(nightsProblem(["2027-01-08", "2027-01-09", "2027-01-15", "2027-01-16"], now), /three/);
  assert.match(nightsProblem(["2027-01-08", "2027-01-08"], now), /twice/);
  assert.match(nightsProblem(["2026-12-30"], now), /gone by/);
  for (const bad of ["2027-02-31", "tomorrow", "2027-1-8", "2027-01-08T00:00", null]) {
    assert.match(nightsProblem([bad], now), /isn't a date/, String(bad));
  }
  assert.match(nightsProblem("2027-01-08", now), /Pick a night/);
});

test("words for nights", () => {
  assert.equal(formatNight("2027-01-08"), "Friday, Jan 8");
  assert.equal(formatNight("2027-01-08", "short"), "Fri\u00a0Jan\u00a08");
  assert.equal(dinnerName(["2027-02-05", "2027-01-30"]), "January dinner");
  assert.equal(listWith("or", []), "");
  assert.equal(listWith("or", ["A"]), "A");
  assert.equal(listWith("or", ["A", "B"]), "A or B");
  assert.equal(listWith("and", ["A", "B", "C"]), "A, B and C");
});

test("the tally sorts nights by date and names who said what", () => {
  const t = tallyNights({
    nights, members, today,
    responses: [said("a", "n8", "yes"), said("a", "n9", "yes"), said("m", "n8", "yes"), said("m", "n9", "maybe"), none("j")],
  });
  assert.deepEqual(t.rows.map((r) => r.date), ["2027-01-08", "2027-01-09"]);
  assert.deepEqual(t.rows[0].yes, ["Alex", "Maya"]);
  assert.deepEqual(t.rows[1].maybe, ["Maya"]);
  // "None of these" is a no for every night
  assert.deepEqual(t.rows[0].no, ["Jordan"]);
  assert.deepEqual(t.rows[0].waiting, ["Sam"]);
  assert.equal(t.answered, 3);
  assert.equal(t.total, 4);
});

test("answers from someone who left the club don't count", () => {
  const t = tallyNights({ nights, members, today, responses: [said("gone", "n8", "yes")] });
  assert.equal(t.answered, 0);
  assert.deepEqual(t.rows[0].yes, []);
});

test("the best night counts yes as two and maybe as one, and a tie goes to the earlier one", () => {
  const best = (responses, day = today) => bestNight(tallyNights({ nights, members, responses, today: day }));
  assert.equal(best([said("a", "n8", "maybe"), said("m", "n8", "maybe"), said("j", "n8", "maybe"), said("a", "n9", "yes")]), "2027-01-08");
  assert.equal(best([said("a", "n9", "yes"), said("m", "n8", "maybe")]), "2027-01-09");
  assert.equal(best([said("a", "n9", "yes"), said("m", "n8", "yes")]), "2027-01-08");
  assert.equal(best([none("a"), none("m")]), null);
  assert.equal(best([]), null);
  // A night that has gone by can't win
  assert.equal(best([said("a", "n8", "yes"), said("m", "n8", "yes"), said("a", "n9", "yes")], "2027-01-09"), "2027-01-09");
});

test("the host's heading", () => {
  const heading = (responses, day = today) => tallyHeading(tallyNights({ nights, members, responses, today: day }));
  assert.equal(heading([said("a", "n8", "yes"), said("m", "n8", "no")]), "2 of 4 have answered");
  assert.equal(heading(["a", "m", "j", "s"].map((id) => said(id, "n8", "yes"))), "Everyone answered.");
  assert.equal(heading(["a", "m", "j", "s"].map(none)), "Nobody can make any of these nights.");
  assert.equal(heading([said("a", "n8", "yes")], "2027-01-10"), "These nights have gone by.");
});

test("who might and who can't", () => {
  const row = (o) => ({ yes: [], maybe: [], no: [], waiting: [], ...o });
  assert.equal(whoCant(row({ yes: ["Alex", "Maya"] })), "Everyone is free");
  assert.equal(whoCant(row({ yes: ["Alex"], maybe: ["Maya"], no: ["Sam", "Jordan"] })), "Maya might. Sam and Jordan can't.");
  assert.equal(whoCant(row({ yes: ["Alex"], waiting: ["Sam"] })), "Waiting for Sam");
  assert.equal(whoCant(row({ yes: ["Alex"], no: ["Maya"], waiting: ["Sam", "Jordan", "Lee"] })), "Maya can't. Waiting for 3 people.");
});

test("answers travel in an address and come back the same", () => {
  const answers = { "2027-01-08": "yes", "2027-01-09": "maybe", "2027-01-15": "no" };
  const text = answersToText(answers);
  assert.equal(encodeURIComponent(text), text);
  assert.deepEqual(answersFromText(text), answers);
});

test("a tampered address gives only real answers", () => {
  assert.deepEqual(answersFromText(null), {});
  assert.deepEqual(answersFromText("hello"), {});
  assert.deepEqual(answersFromText("2027-01-08-yes.2027-13-45-yes.2027-01-09-sure"), { "2027-01-08": "yes" });
  assert.deepEqual(Object.keys(answersFromText(Array.from({ length: 28 }, (_, i) => `2027-01-${String(i + 1).padStart(2, "0")}-yes`).join("."))).length, 10);
});

test("the card says where dinner might be, once someone has an idea", () => {
  assert.equal(maybePlaces([]), null);
  assert.equal(maybePlaces(["Little Harbor"]), "Maybe at Little Harbor");
  assert.equal(maybePlaces(["Little Harbor", "Casa Nopal"]), "Maybe at Little Harbor or Casa Nopal");
  assert.equal(maybePlaces(["Little Harbor", "Casa Nopal", "Slow Broth"]), "Maybe at Little Harbor or 2 others");
});

test("the host is told which nights they're in for", () => {
  assert.equal(inForNights(1), "You're in");
  assert.equal(inForNights(2), "You're in for both nights");
  assert.equal(inForNights(3), "You're in for all three");
});

test("today is the day where the dinner is, not on the server", () => {
  const now = new Date("2027-01-02T03:00:00Z");
  assert.equal(todayIn("America/Chicago", now), "2027-01-01");
  assert.equal(todayIn("Europe/Paris", now), "2027-01-02");
  assert.equal(todayIn(null, now), "2027-01-01");
});

test("someone's own answers, by night", () => {
  const responses = [said("m", "n8", "yes"), said("a", "n9", "no")];
  assert.deepEqual(myAnswers(responses, "m", nights), { "2027-01-08": "yes" });
  assert.deepEqual(myAnswers(responses, "s", nights), {});
  // "None of these" from before the redesign counts as No to every night
  assert.deepEqual(myAnswers([none("m")], "m", nights), { "2027-01-08": "no", "2027-01-09": "no" });
});

test("only answers to nights that were offered get saved", () => {
  const answers = { "2027-01-08": "yes", "2027-01-09": "maybe", "2027-03-01": "yes" };
  assert.deepEqual(rowsToSave(answers, nights), [
    { date_id: "n9", available: "maybe" }, { date_id: "n8", available: "yes" },
  ]);
  assert.deepEqual(rowsToSave({ "2027-01-08": "definitely" }, nights), []);
  assert.deepEqual(rowsToSave(null, nights), []);
});

test("how many can make a night", () => {
  const row = (yes) => ({ yes: Array(yes).fill("x") });
  assert.equal(nightCount(row(4), 4), "All 4 can");
  assert.equal(nightCount(row(2), 2), "Both can");
  assert.equal(nightCount(row(2), 4), "2 of 4 can");
  assert.equal(nightCount(row(0), 4), "0 of 4 can");
  assert.equal(nightCount(row(1), 1), "1 of 1 can");
});

test("what someone reads after answering", () => {
  assert.equal(replyHeading({ a: "yes", b: "no" }), "You're in.");
  assert.equal(replyHeading({ a: "maybe", b: "no" }), "Thanks for telling us.");
  assert.equal(replyHeading({ a: "no" }), "Thanks for telling us.");
});
