import test from "node:test";
import assert from "node:assert/strict";
import { sendDinnerCancelled } from "../lib/email.ts";

/** Runs an email function and returns what it would have handed to Resend. */
async function capture(send) {
  const realFetch = globalThis.fetch;
  let sent;
  globalThis.fetch = async (_url, options) => {
    sent = JSON.parse(options.body);
    return new Response("{}", { status: 200 });
  };
  try {
    await send();
  } finally {
    globalThis.fetch = realFetch;
  }
  return sent;
}

const cancelled = (dinnerName) =>
  capture(() =>
    sendDinnerCancelled({ to: "a@example.test", clubName: "Ramen Rats", dinnerName, clubUrl: "https://example.test" })
  );

test("cancellation email names the dinner without repeating the word", async () => {
  const { subject, html } = await cancelled("Dinner · January 2027");
  assert.equal(subject, "Cancelled: Dinner · January 2027");
  const text = html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
  assert.ok(text.includes("Dinner · January 2027 for Ramen Rats has been cancelled."), text);
});

test("cancellation email escapes the dinner's name", async () => {
  const { html } = await cancelled("<b>Tacos</b>");
  assert.ok(html.includes("&lt;b&gt;Tacos&lt;/b&gt;"));
});
