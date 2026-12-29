import { test } from "node:test";
import assert from "node:assert/strict";
import { bookingStatus, dinnerStage, seatsProblem } from "../lib/dinner-stage.ts";

const NOW = new Date("2027-01-05T18:00:00Z"); // Tuesday noon in Chicago
const club = {
  clubId: "c", status: "seeking_reservation", targetDate: "2027-01-08T12:00:00Z", reservationAt: null,
  timezone: "America/Chicago", ratingsOpenUntil: null, hasPlace: true,
};
const booked = (at, more) => ({ ...club, status: "confirmed", reservationAt: at, ...more });
const stage = (dinner, more) =>
  dinnerStage({ dinner, userId: "me", isHost: false, attempts: [], answer: "going", rated: false, average: null, now: NOW, ...more });
const says = ({ moment, heading, button }) => [moment, heading, button];

test("a place is picked and nobody is booking", () => {
  assert.deepEqual(says(stage(club)), ["open", "Dinner's on", "book"]);
});

test("someone else is booking, so booking isn't the main button", () => {
  assert.deepEqual(says(stage(club, { attempts: [{ userId: "jordan", status: "attempting" }] })), ["open", "Dinner's on", null]);
});

test("you're booking, or waiting for a table", () => {
  assert.deepEqual(says(stage(club, { attempts: [{ userId: "me", status: "attempting" }] })), ["trying", "You're on table duty", "got-table"]);
  // Someone who said they got it, and never filled in the details
  assert.equal(stage(club, { attempts: [{ userId: "me", status: "succeeded" }] }).moment, "trying");
  const waiting = { ...club, status: "waitlisted" };
  assert.deepEqual(says(stage(waiting, { attempts: [{ userId: "me", status: "waitlisted" }] })), ["waiting", "On the waitlist", "got-table"]);
  assert.equal(stage(waiting, { attempts: [{ userId: "jordan", status: "waitlisted" }] }).moment, "open");
  assert.equal(stage(club, { attempts: [{ userId: "me", status: "abandoned" }] }).button, "book");
});

test("a booked table counts down in the dinner's own days", () => {
  assert.deepEqual(says(stage(booked("2027-01-16T01:30:00Z"))), ["booked", "10 days to go", "calendar"]);
  assert.deepEqual(says(stage(booked("2027-01-07T01:30:00Z"))), ["booked", "Tomorrow", "calendar"]);
});

test("the day itself: tonight, or today for a table before 5 PM", () => {
  assert.deepEqual(says(stage(booked("2027-01-06T03:00:00Z"))), ["today", "It's tonight", "directions"]); // 9 PM
  assert.deepEqual(says(stage(booked("2027-01-05T22:00:00Z"))), ["today", "It's today", "directions"]); // 4 PM
  // Still tonight an hour after sitting down
  assert.equal(stage(booked("2027-01-06T01:30:00Z"), { now: new Date("2027-01-06T02:30:00Z") }).heading, "It's tonight");
});

test("a dinner that has passed waits for its host", () => {
  const passed = booked("2027-01-02T01:30:00Z"); // Friday evening
  assert.deepEqual(says(stage(passed)), ["passed", "Dinner was Friday", null]);
  assert.deepEqual(says(stage(passed, { isHost: true })), ["passed", "Dinner was Friday", "finish"]);
  assert.equal(stage(booked("2026-12-19T01:30:00Z")).heading, "Dinner was Dec 18");
  // Never booked, or no place to rate
  assert.equal(stage({ ...club, targetDate: "2027-01-04T12:00:00Z" }, { isHost: true }).button, "finish");
  assert.equal(stage({ ...club, targetDate: "2027-01-04T12:00:00Z", hasPlace: false }, { isHost: true }).button, null);
});

test("a night that just passed somewhere else hasn't passed here", () => {
  const now = new Date("2027-01-09T05:30:00Z"); // Friday 11:30 PM in Chicago, Saturday in New York
  assert.equal(stage(club, { now }).moment, "open");
  assert.equal(stage({ ...club, timezone: "America/New_York" }, { now }).moment, "passed");
});

test("over: rate it, unless you weren't there", () => {
  const over = booked("2027-01-02T01:30:00Z", { status: "completed", ratingsOpenUntil: "2027-01-09T01:30:00Z" });
  assert.deepEqual(says(stage(over)), ["rate", "How was it?", "rate"]);
  assert.equal(stage(over, { answer: null }).moment, "rate");
  assert.deepEqual(says(stage(over, { answer: "not_going" })), ["missed", "Dinner was Friday", "plan"]);
  assert.deepEqual(says(stage(over, { rated: true, average: 4.5 })), ["rated", "4.5 out of 5", "plan"]);
  assert.equal(stage(over, { rated: true, average: 4 }).heading, "4 out of 5");
  assert.equal(stage(over, { answer: "not_going", rated: true, average: 4 }).moment, "rated");
});

test("ratings closed", () => {
  const closed = booked("2026-12-02T01:30:00Z", { status: "completed", ratingsOpenUntil: "2026-12-09T01:30:00Z" });
  assert.deepEqual(says(stage(closed, { average: 3.6666 })), ["closed", "3.7 out of 5", "plan"]);
  assert.deepEqual(says(stage(closed)), ["closed", "Nobody rated this one", "plan"]);
});

test("cancelled wins over everything else", () => {
  assert.deepEqual(says(stage({ ...club, status: "cancelled" }, { isHost: true })), ["cancelled", "This one's off", "plan"]);
});

test("a one-off has no table to book: it counts down to its own time", () => {
  const oneOff = { ...club, clubId: null, status: "polling", targetDate: "2027-01-16T01:30:00Z" };
  assert.deepEqual(says(stage(oneOff)), ["booked", "10 days to go", "calendar"]);
  assert.equal(stage({ ...oneOff, targetDate: "2027-01-06T01:30:00Z" }).heading, "It's tonight");
  assert.equal(stage({ ...oneOff, targetDate: "2027-01-04T01:30:00Z" }, { isHost: true }).button, "finish");
});

test("who's on the table", () => {
  const line = (attempts) => bookingStatus(attempts, "me");
  assert.equal(line([]), null);
  assert.equal(line([{ userId: "a", name: "Jordan", status: "attempting" }]), "Jordan is trying to book a table.");
  assert.equal(line([{ userId: "a", name: "Jordan", status: "attempting" }, { userId: "b", name: "Sam", status: "attempting" }]), "Jordan and Sam are trying to book a table.");
  assert.equal(line([{ userId: "a", name: "Jordan", status: "waitlisted" }]), "Jordan is on the waitlist.");
  assert.equal(line([{ userId: "a", name: "Jordan", status: "waitlisted" }, { userId: "b", name: "Sam", status: "attempting" }]), "Jordan is on the waitlist. Sam is trying to book a table.");
  // Yourself is in the heading already
  assert.equal(line([{ userId: "me", name: "Me", status: "attempting" }]), null);
});

test("a table that doesn't fit", () => {
  assert.equal(seatsProblem(4, 6), "Table for 4, but 6 are coming.");
  assert.equal(seatsProblem(6, 4), "Table for 6, but 4 are coming.");
  assert.equal(seatsProblem(4, 1), "Table for 4, but 1 person is coming.");
  assert.equal(seatsProblem(4, 4), null);
  assert.equal(seatsProblem(null, 4), null);
  assert.equal(seatsProblem(4, 0), null);
});
