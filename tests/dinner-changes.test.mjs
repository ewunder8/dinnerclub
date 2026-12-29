import { test } from "node:test";
import assert from "node:assert/strict";
import { bookedTime, planChange } from "../lib/dinner-changes.ts";

const NOW = new Date("2027-01-05T18:00:00Z");
const unbooked = { clubId: "c", status: "seeking_reservation", stage: "winner", targetDate: "2027-01-08T12:00:00+00:00", reservationAt: null, timezone: "America/Chicago", placeId: "r1" };
const booked = { ...unbooked, status: "confirmed", reservationAt: "2027-01-09T01:30:00+00:00" }; // Friday 7:30 PM
const oneOff = { ...booked, clubId: null, status: "polling", stage: "restaurant_voting", targetDate: "2027-01-09T01:30:00+00:00", reservationAt: null };
const plan = (dinner, change) => planChange(dinner, change, NOW);

test("a club night without a table moves as a plain day", () => {
  assert.deepEqual(plan(unbooked, { night: "2027-01-09" }), { update: { target_date: "2027-01-09T12:00:00.000Z" } });
});

test("a booked dinner moves its booking too, and keeps the time", () => {
  assert.deepEqual(plan(booked, { night: "2027-01-09" }), {
    update: { target_date: "2027-01-09T12:00:00.000Z", reservation_datetime: "2027-01-10T01:30:00.000Z" },
  });
  assert.deepEqual(plan(booked, { time: "20:00" }), {
    update: { target_date: "2027-01-08T12:00:00.000Z", reservation_datetime: "2027-01-09T02:00:00.000Z" },
  });
});

test("a one-off keeps one moment, copied to the booking once its list is closed", () => {
  assert.deepEqual(plan(oneOff, { time: "20:00" }), { update: { target_date: "2027-01-09T02:00:00.000Z" } });
  assert.deepEqual(plan({ ...oneOff, status: "confirmed", reservationAt: oneOff.targetDate }, { time: "20:00" }), {
    update: { target_date: "2027-01-09T02:00:00.000Z", reservation_datetime: "2027-01-09T02:00:00.000Z" },
  });
});

test("a new place drops the old one's confirmation number", () => {
  assert.deepEqual(plan(unbooked, { placeId: "r2" }), { update: { winning_restaurant_place_id: "r2" } });
  assert.deepEqual(plan(booked, { placeId: "r2" }), {
    update: { winning_restaurant_place_id: "r2", confirmation_number: null, reservation_platform: null },
  });
});

test("nothing really changed", () => {
  assert.deepEqual(plan(booked, { night: "2027-01-08", time: "19:30", placeId: "r1" }), { update: null });
  assert.deepEqual(plan(unbooked, { night: "2027-01-08" }), { update: null });
  assert.deepEqual(plan(booked, {}), { update: null });
});

test("changes that can't be made", () => {
  assert.ok(plan(booked, { night: "2027-01-04" }).error); // gone by
  assert.ok(plan(booked, { night: "2027-02-31" }).error);
  assert.ok(plan(booked, { time: "25:00" }).error);
  assert.ok(plan({ ...booked, status: "completed" }, { night: "2027-01-09" }).error);
  assert.ok(plan({ ...unbooked, stage: "date_voting", placeId: null }, { night: "2027-01-09" }).error); // still being picked
  assert.ok(plan({ ...unbooked, stage: "restaurant_voting", placeId: null }, { placeId: "r2" }).error);
  // The night can move while the place is still being voted on
  assert.ok(plan({ ...unbooked, stage: "restaurant_voting", placeId: null }, { night: "2027-01-09" }).update);
});

test("when a table is booked for", () => {
  assert.equal(bookedTime("2027-01-08", "19:30", "America/Chicago", NOW), "2027-01-09T01:30:00.000Z");
  assert.equal(bookedTime("2027-01-05", "19:30", "America/Chicago", NOW), "2027-01-06T01:30:00.000Z");
  assert.equal(bookedTime("2027-01-04", "19:30", "America/Chicago", NOW), null);
  assert.equal(bookedTime("2027-01-08", "", "America/Chicago", NOW), null);
  assert.equal(bookedTime("nope", "19:30", "America/Chicago", NOW), null);
});

test("an old one-off without a night needs both, and gets one moment", () => {
  const empty = { ...oneOff, targetDate: null };
  assert.ok(plan(empty, { night: "2027-01-09" }).error);
  assert.deepEqual(plan(empty, { night: "2027-01-09", time: "19:30" }), { update: { target_date: "2027-01-10T01:30:00.000Z" } });
});
