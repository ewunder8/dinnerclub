import test from "node:test";
import assert from "node:assert/strict";
import { oneOffLinkState } from "../lib/one-off-link.ts";

const now = new Date("2027-01-05T18:00:00Z");
const invite = { status: "active", expires_at: "2027-01-20T00:00:00Z" };
const dinner = { status: "polling", target_date: "2027-01-08T01:30:00Z" };
const state = (over = {}) => oneOffLinkState({ invite, dinner, isGuest: false, now, ...over });

test("a new guest is asked, not answered for", () => {
  assert.equal(state(), "ask");
  assert.equal(state({ dinner: { ...dinner, target_date: null } }), "ask");
});

test("hosts and people who already answered go to the dinner, whatever happened since", () => {
  for (const status of ["polling", "confirmed", "completed", "cancelled"]) {
    assert.equal(state({ isGuest: true, dinner: { ...dinner, status } }), "dinner");
  }
  assert.equal(state({ isGuest: true, invite: { ...invite, expires_at: "2027-01-01T00:00:00Z" } }), "dinner");
});

test("a link that leads nowhere", () => {
  assert.equal(state({ invite: null }), "not_found");
  assert.equal(state({ dinner: null }), "not_found");
});

test("cancelled, finished and closed dinners take no new answers", () => {
  assert.equal(state({ dinner: { ...dinner, status: "cancelled" } }), "cancelled");
  assert.equal(state({ dinner: { ...dinner, status: "completed" } }), "past");
  assert.equal(state({ dinner: { ...dinner, status: "confirmed" } }), "closed");
});

test("a dinner is over six hours after it starts, even if nobody finished it", () => {
  assert.equal(state({ dinner: { ...dinner, target_date: "2027-01-05T12:01:00Z" } }), "ask");
  assert.equal(state({ dinner: { ...dinner, target_date: "2027-01-05T11:59:00Z" } }), "past");
  assert.equal(state({ dinner: { status: "confirmed", target_date: "2027-01-05T11:59:00Z" } }), "past");
});

test("the link works until the dinner, however long ago it was made", () => {
  assert.equal(state({ invite: { ...invite, expires_at: "2027-01-01T00:00:00Z" } }), "ask");
});

test("switched-off links say so, but a cancelled dinner matters more", () => {
  assert.equal(state({ invite: { ...invite, status: "revoked" } }), "expired");
  assert.equal(state({ invite: { ...invite, status: "revoked" }, dinner: { ...dinner, status: "cancelled" } }), "cancelled");
});
