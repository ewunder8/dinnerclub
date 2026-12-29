import test from "node:test";
import assert from "node:assert/strict";
import { needsConfirmation, resendErrorMessage, wasJustConfirmed } from "../lib/email-confirmation.ts";

test("only an unconfirmed email offers a new link", () => {
  assert.equal(needsConfirmation({ code: "email_not_confirmed" }), true);
  assert.equal(needsConfirmation({ code: "invalid_credentials" }), false);
  assert.equal(needsConfirmation(null), false);
});

test("asking again too soon says to wait", () => {
  assert.equal(resendErrorMessage({ code: "over_email_send_rate_limit" }), "It's too soon to send another. Wait a minute, then try again.");
  assert.equal(resendErrorMessage({ code: "unexpected_failure" }), "Couldn't send it. Try again in a minute.");
});

test("a re-sent link that confirmed the email is recognised", () => {
  assert.equal(wasJustConfirmed("#access_token=abc&refresh_token=def&type=signup"), true);
  assert.equal(wasJustConfirmed("#error=access_denied&error_code=otp_expired"), false);
  assert.equal(wasJustConfirmed("#access_token=abc&type=recovery"), false);
  assert.equal(wasJustConfirmed(""), false);
});
