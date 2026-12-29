import test from "node:test";
import assert from "node:assert/strict";
import { memberName } from "../lib/member-name.ts";

test("people without a name go by the start of their email, never the whole address", () => {
  assert.equal(memberName({ name: " Maya Chen ", email: "maya@example.com" }), "Maya Chen");
  assert.equal(memberName({ name: "", email: "theo@example.com" }), "theo");
  assert.equal(memberName({ name: "sam@example.com", email: null }), "sam");
  assert.equal(memberName(null), "Member");
  assert.equal(memberName({ name: null, email: null }), "Member");
});
