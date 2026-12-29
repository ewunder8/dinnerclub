import test from "node:test";
import assert from "node:assert/strict";
import { shownStep, wantedStep } from "../lib/steps.ts";

test("the address says which step", () => {
  assert.equal(wantedStep("2"), 2);
  for (const odd of [null, "", "nope", "0", "-3"]) assert.equal(wantedStep(odd), 1);
});

test("nobody gets past what they've answered", () => {
  assert.equal(shownStep({ wanted: 3, last: 2, reached: 3 }), 2);
  assert.equal(shownStep({ wanted: 2, last: 3, reached: 3 }), 2);
});

test("after a refresh, typing an answer doesn't jump ahead to the step in the address", () => {
  // The answers are gone, so they start again from the first question
  assert.equal(shownStep({ wanted: 3, last: 1, reached: 1 }), 1);
  // One letter typed: the next question is allowed now, but they haven't pressed Next
  assert.equal(shownStep({ wanted: 3, last: 2, reached: 1 }), 1);
  assert.equal(shownStep({ wanted: 3, last: 3, reached: 1 }), 1);
});
