import test from "node:test";
import assert from "node:assert/strict";
import { inviteNeedsRenewal, dinnerNight, upcomingNights, dinnerLinkState, hostFirstName, dinnerLinkPath, joinCompletePath } from "../lib/dinner-link.ts";

const now = new Date("2027-01-05T18:00:00Z");
const invite = { club_id: "A", status: "active", expires_at: "2027-01-20T00:00:00Z" };
const dinner = { club_id: "A", status: "polling", target_date: null };
const state = (over = {}) => dinnerLinkState({ invite, dinner, isMember: false, now, ...over });

test("a stranger sees open nights, or the locked one", () => {
  assert.equal(state(), "nights_open");
  assert.equal(state({ dinner: { ...dinner, target_date: "2027-01-08T12:00:00Z" } }), "night_locked");
});

test("members go to the dinner whatever happened to the invite", () => {
  for (const i of [invite, null, { ...invite, status: "revoked" }, { ...invite, expires_at: "2027-01-01T00:00:00Z" }]) {
    assert.equal(state({ invite: i, isMember: true }), "member");
  }
  assert.equal(state({ isMember: true, dinner: { ...dinner, status: "cancelled" } }), "member");
});

test("a link that doesn't match shows nothing", () => {
  assert.equal(state({ invite: null }), "not_found");
  assert.equal(state({ dinner: null }), "not_found");
  assert.equal(state({ dinner: { ...dinner, club_id: "B" } }), "not_found");
  assert.equal(state({ dinner: { ...dinner, club_id: null }, invite: { ...invite, club_id: null } }), "not_found");
});

test("ended invites and cancelled dinners say so", () => {
  assert.equal(state({ invite: { ...invite, expires_at: "2027-01-05T17:59:00Z" } }), "invite_ended");
  assert.equal(state({ invite: { ...invite, status: "revoked" } }), "invite_ended");
  assert.equal(state({ dinner: { ...dinner, status: "cancelled" } }), "cancelled");
});

test("a dinner counts as past once it's completed or its day is over", () => {
  assert.equal(state({ dinner: { ...dinner, status: "completed" } }), "past");
  assert.equal(state({ dinner: { ...dinner, target_date: "2027-01-03T12:00:00Z" } }), "past");
  assert.equal(state({ dinner: { ...dinner, target_date: "2027-01-05T12:00:00Z" } }), "night_locked");
});

test("the host is a first name or nothing", () => {
  assert.equal(hostFirstName("  Maya Chen "), "Maya");
  assert.equal(hostFirstName("maya@example.com"), null);
  assert.equal(hostFirstName(""), null);
  assert.equal(hostFirstName(null), null);
});

test("paths", () => {
  assert.equal(dinnerLinkPath("abc", "D1"), "/join/abc/D1");
  assert.equal(joinCompletePath("abc", "D1"), "/join/abc/complete?dinner=D1");
  assert.equal(dinnerLinkPath("abc", "../x?y"), "/join/abc/..%2Fx%3Fy");
});

test("answers ride along to the join page", () => {
  assert.equal(joinCompletePath("tok", "d1", { "2027-01-08": "yes" }), "/join/tok/complete?dinner=d1&answers=2027-01-08-yes");
  assert.equal(joinCompletePath("tok", "d1", {}), "/join/tok/complete?dinner=d1");
});

test("an invite with under 7 days left is renewed before sharing", () => {
  assert.equal(inviteNeedsRenewal("2027-01-12T17:59:00Z", now), true);
  assert.equal(inviteNeedsRenewal("2027-01-12T18:01:00Z", now), false);
});

const booked = (at, over = {}) => ({ ...dinner, status: "confirmed", timezone: "America/Chicago", reservation_datetime: at, ...over });

test("a booking replaces the locked night", () => {
  const later = booked("2027-01-16T01:00:00Z", { target_date: "2027-01-03T12:00:00Z" });
  assert.equal(state({ dinner: later }), "night_locked");
  assert.deepEqual(dinnerNight(later), { at: "2027-01-16T01:00:00Z", timeZone: "America/Chicago" });
  assert.equal(state({ dinner: booked("2027-01-16T01:00:00Z") }), "night_locked");
});

test("a booked dinner is past once the evening is over", () => {
  assert.equal(state({ dinner: booked("2027-01-05T13:00:00Z") }), "night_locked");
  assert.equal(state({ dinner: booked("2027-01-05T11:00:00Z") }), "past");
});

test("a booking only counts while the dinner is confirmed", () => {
  const undone = booked("2027-01-16T01:00:00Z", { status: "polling", target_date: "2027-01-08T12:00:00Z" });
  assert.deepEqual(dinnerNight(undone), { at: "2027-01-08T12:00:00Z", timeZone: "UTC" });
  assert.equal(dinnerNight(dinner), null);
});

test("nights that are over aren't offered", () => {
  assert.deepEqual(upcomingNights(["2027-01-03", "2027-01-05", "2027-01-08"], now), ["2027-01-05", "2027-01-08"]);
  assert.deepEqual(upcomingNights(["2027-01-01"], now), []);
});
