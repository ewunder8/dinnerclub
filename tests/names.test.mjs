import test from "node:test";
import assert from "node:assert/strict";
import { firstName, hostedBy, memberName } from "../lib/member-name.ts";

test("people without a name go by the start of their email, never the whole address", () => {
  assert.equal(memberName({ name: " Maya Chen ", email: "maya@example.com" }), "Maya Chen");
  assert.equal(memberName({ name: "", email: "theo@example.com" }), "theo");
  assert.equal(memberName({ name: "sam@example.com", email: null }), "sam");
  assert.equal(memberName(null), "Member");
  assert.equal(memberName({ name: null, email: null }), "Member");
});

test("the card names every host, starting with you", () => {
  const maya = { id: "m", name: "Maya" }, theo = { id: "t", name: "Theo" }, sam = { id: "s", name: "Sam" };
  assert.equal(hostedBy([maya], "t"), "Hosted by Maya");
  assert.equal(hostedBy([maya], "m"), "Hosted by you");
  assert.equal(hostedBy([maya, theo, sam], "t"), "Hosted by you, Maya and Sam");
  assert.equal(hostedBy([], "m"), null);
});

test("emails use first names, and never a full email address", () => {
  assert.equal(firstName({ name: " Maya  Host ", email: "m@example.test" }), "Maya");
  assert.equal(firstName({ name: null, email: "theo@example.test" }), "theo");
  assert.equal(firstName({ name: "sam@example.test", email: null }), "sam");
  assert.equal(firstName(null), "Someone");
});
