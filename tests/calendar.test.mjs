import test from "node:test";
import assert from "node:assert/strict";
import { calendarFile, dinnerEvent, googleCalendarUrl, outlookCalendarUrl } from "../lib/calendar.ts";

const event = dinnerEvent({
  dinnerId: "d1", who: "Ramen Rats", place: { name: "Little Harbor", address: "14 Pier St; Suite 2, Chicago", phone: "(312) 555-0142" },
  at: "2027-01-09T01:30:00+00:00", confirmation: "RH4821", url: "https://example.test/d1",
});

test("the event says who and where, and lasts two hours", () => {
  assert.equal(event.title, "Ramen Rats at Little Harbor");
  assert.equal(event.location, "Little Harbor, 14 Pier St; Suite 2, Chicago");
  assert.equal(event.end.getTime() - event.start.getTime(), 2 * 60 * 60 * 1000);
  assert.ok(event.details.includes("RH4821") && event.details.includes("https://example.test/d1"));
});

test("a calendar file can be added twice without making two events", () => {
  const file = calendarFile(event);
  assert.ok(file.includes("UID:d1@dinnerclub.app\r\n"));
  assert.ok(file.includes("DTSTART:20270109T013000Z\r\nDTEND:20270109T033000Z"));
  assert.ok(file.includes("LOCATION:Little Harbor\\, 14 Pier St\\; Suite 2\\, Chicago"));
  assert.ok(!/[^\r]\n/.test(file));
});

test("calendar links carry the same event", () => {
  const google = new URL(googleCalendarUrl(event)).searchParams;
  assert.equal(google.get("text"), event.title);
  assert.equal(google.get("dates"), "20270109T013000Z/20270109T033000Z");
  const outlook = new URL(outlookCalendarUrl(event)).searchParams;
  assert.equal(outlook.get("subject"), event.title);
  assert.equal(outlook.get("startdt"), "2027-01-09T01:30:00.000Z");
});

test("a line break in a name can't add lines to the file", () => {
  const file = calendarFile({ ...event, title: "Hi\r\nATTENDEE:x" });
  assert.ok(file.includes("SUMMARY:Hi\\nATTENDEE:x"));
});
