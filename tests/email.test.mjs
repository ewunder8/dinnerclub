import test from "node:test";
import assert from "node:assert/strict";
import * as email from "../lib/email.ts";
import { peopleToEmail } from "../lib/email-preferences.ts";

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

const to = { email: "a@example.test", stopUrl: "https://example.test/stop?a=1&b=2" };
const club = { name: "Ramen Rats", emoji: "🍜", color: "tomato" };
const place = { name: "Little Harbor", address: "14 Pier St, Chicago, IL 60601, USA" };
const booked = email.momentWhen("2027-01-09T01:30:00Z", "America/Chicago");
const night = email.dayWhen("2027-01-08T12:00:00+00:00");
const url = "https://example.test/go";

test("times read in the dinner's own time zone, and plain nights have no time", () => {
  assert.deepEqual(booked, { long: "Friday, Jan 8, 7:30 PM", short: "Fri, Jan 8 at 7:30 PM", time: "7:30 PM" });
  assert.deepEqual(night, { long: "Friday, Jan 8", short: "Fri, Jan 8", time: null });
});

// subject, button and something the card must say, for every email
const EMAILS = [
  ["Maya invited you to Ramen Rats", "Join Ramen Rats", "6 people, Chicago", () => email.sendInviteToClub(to.email, { inviterName: "Maya", club, memberCount: 6, city: "Chicago", worksUntil: "Jan 28", url })],
  ["Theo joined Ramen Rats", "See your club", "That makes 6 of you", () => email.sendMemberJoined(to.email, { memberName: "Theo", club, memberCount: 6, url })],
  ["Which nights work for you?", "Pick your nights", "Saturday, Jan 9", () => email.sendNewDinner(to, { club, hostName: "Maya", nights: ["2027-01-08", "2027-01-09"], url })],
  ["It's on: Ramen Rats, Friday, Jan 8", "Suggest a place", "Friday, Jan 8", () => email.sendNightSet(to, { club, when: night, places: [], url })],
  ["It's on: Ramen Rats, Friday, Jan 8", "Vote", "Casa Nopal", () => email.sendNightSet(to, { club, when: night, places: ["Little Harbor", "Casa Nopal"], url })],
  ["We're going to Little Harbor. Are you in?", "Say if you're coming", "14 Pier St, Chicago", () => email.sendPlacePicked(to, { club, place, when: night, url })],
  ["Booked: Little Harbor, Fri, Jan 8 at 7:30 PM", "Add to my calendar", "Table for 4, booked by Alex", () => email.sendBooked(to, { club, place, when: booked, partySize: 4, bookedBy: "Alex", url })],
  ["Tomorrow, 7:30 PM: Little Harbor", "Get directions", "Friday, Jan 8, 7:30 PM", () => email.sendReminder(to, { club, place, when: booked, partySize: 4, directionsUrl: url, url })],
  ["How was Little Harbor?", "One of the best", "Little Harbor", () => email.sendRatingPrompt(to, { club, place, when: booked, url })],
  ["Cancelled: Ramen Rats, Friday, Jan 8", "Plan another one", "Maya called it off", () => email.sendCancelled(to, { club, place, when: night, cancelledBy: "Maya", url })],
  ["2 spare seats at Copper Lantern, Fri, Jan 8", "Ask for a seat", "Window table", () => email.sendSeatsOffered(to, { club, posterName: "Maya", seats: 2, restaurantName: "Copper Lantern", when: booked, note: "Window table", url })],
  ["Jordan wants your seat at Slow Broth", "Answer Jordan", "Slow Broth", () => email.sendSeatWanted(to, { club, requesterName: "Jordan", restaurantName: "Slow Broth", when: booked, url })],
  ["The seat at Copper Lantern is yours", "Add to my calendar", "Maya is expecting you", () => email.sendSeatAnswer(to, { club, answer: "given", posterName: "Maya", restaurantName: "Copper Lantern", when: booked, url })],
  ["The seat at Copper Lantern is taken", "Plan a dinner", "Maya gave it to someone else", () => email.sendSeatAnswer(to, { club, answer: "taken", posterName: "Maya", restaurantName: "Copper Lantern", when: booked, url })],
  ["About the seat at Copper Lantern", "Plan a dinner", "Maya said no this time", () => email.sendSeatAnswer(to, { club, answer: "no", posterName: "Maya", restaurantName: "Copper Lantern", when: booked, url })],
  ["The seat at Copper Lantern is off", "Plan a dinner", "Maya took the offer down", () => email.sendSeatAnswer(to, { club, answer: "off", posterName: "Maya", restaurantName: "Copper Lantern", when: booked, url })],
];

for (const [subject, button, says, send] of EMAILS) {
  test(`"${subject}" with the button "${button}"`, async () => {
    const sent = await capture(send);
    assert.equal(sent.subject, subject);
    const words = sent.html.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ");
    for (const part of [button, says, club.name]) {
      assert.ok(words.includes(part), `the email should say "${part}": ${words}`);
      assert.ok(sent.text.includes(part), `the plain version should say "${part}": ${sent.text}`);
    }
    assert.ok(sent.html.includes(`href="${url}`));
    assert.ok(sent.text.includes(url));
  });
}

test("only emails people can turn off offer to stop, and the address is safe inside the page", async () => {
  const planned = await capture(() => email.sendNewDinner(to, { club, hostName: "Maya", nights: ["2027-01-08"], url }));
  assert.ok(planned.html.includes('href="https://example.test/stop?a=1&amp;b=2"'));
  assert.ok(planned.html.includes("Stop these emails"));
  assert.ok(planned.text.includes(to.stopUrl));
  const invite = await capture(() => email.sendInviteToClub(to.email, { inviterName: "Maya", club, memberCount: 1, city: null, worksUntil: "Jan 28", url }));
  assert.ok(!invite.html.includes("Stop these emails"));
  assert.ok(invite.html.includes("1 person"));
});

test("whatever people type stays text, and never breaks the subject", async () => {
  const nasty = { name: '<b onclick="x">Tacos</b>\n$& ', emoji: "<i>", color: "nope" };
  const sent = await capture(() => email.sendCancelled(to, { club: nasty, place: { name: "<img>", address: null }, when: night, cancelledBy: "<a>", url }));
  assert.equal(sent.subject, 'Cancelled: <b onclick="x">Tacos</b> $& , Friday, Jan 8'.replace(/\s+/g, " "));
  for (const tag of ["<b onclick", "<img>", "<a>", "<i>"]) assert.ok(!sent.html.includes(tag), tag);
  assert.ok(sent.html.includes("&lt;img&gt;"));
});

test("the card is the club's color, gold when it has none, and grey once it's off", async () => {
  const html = async (send) => (await capture(send)).html;
  assert.ok((await html(() => email.sendPlacePicked(to, { club, place, when: night, url }))).includes("#c9341f"));
  assert.ok((await html(() => email.sendPlacePicked(to, { club: { name: "x" }, place, when: night, url }))).includes("#f5c842"));
  assert.ok(!(await html(() => email.sendCancelled(to, { club, place: null, when: null, cancelledBy: null, url }))).includes("#c9341f"));
});

test("the card blends two colors, with the plain one for email programs that can't", async () => {
  const { html } = await capture(() => email.sendPlacePicked(to, { club, place, when: night, url }));
  assert.match(html, /<td bgcolor="#c9341f" style="background-color:#c9341f;background-image:linear-gradient\(/);
  const off = await capture(() => email.sendCancelled(to, { club, place: null, when: null, cancelledBy: null, url }));
  assert.ok(!off.html.includes("linear-gradient"));
});

test("a one-off goes by its own name and says why you got it", async () => {
  const sent = await capture(() => email.sendBooked(to, { club: { name: "Maya's birthday", emoji: "🎂", oneOff: true }, place, when: booked, partySize: 3, bookedBy: null, url }));
  assert.ok(sent.text.includes("because you're on the list for Maya's birthday"));
  // Closing the guest list doesn't mean there's a table
  assert.equal(sent.subject, "It's on: Little Harbor, Fri, Jan 8 at 7:30 PM");
  assert.ok(sent.text.includes("3 people are coming"));
});

test("emails skip people who turned them off, who've said no, or who did it themselves", () => {
  const person = (id, settings = null) => ({ id, email: `${id}@example.test`, email_notifications: settings });
  const people = [person("yes"), person("off", { dinner_reminder: false }), person("other", { voting_open: false }), person("no"), person("me"), null, { ...person("blank"), email: "" }];
  assert.deepEqual(peopleToEmail(people, "dinner_reminder", ["no", "me"]).map((p) => p.id), ["yes", "other"]);
});

test("rating emails have a number for each score, and none of them saves anything", async () => {
  const { html, text, subject } = await capture(() => email.sendRatingPrompt(to, { club, place, when: booked, url }));
  assert.equal(subject, "How was Little Harbor?");
  for (const stars of [1, 2, 3, 4, 5]) assert.ok(html.includes(`href="${url}?stars=${stars}"`), `${stars} is missing`);
  assert.ok(html.includes("Not for us") && html.includes("One of the best"));
  assert.ok(text.includes(`${url}?stars=5`));
});

test("a booked email leads to the calendar, and a reminder has a way out", async () => {
  const table = { club, place, when: booked, partySize: 4, url };
  const { html } = await capture(() => email.sendBooked(to, { ...table, bookedBy: "Jordan" }));
  assert.ok(html.includes(`href="${url}?calendar=1"`) && html.includes("Add to my calendar"));
  const reminder = await capture(() => email.sendReminder(to, { ...table, directionsUrl: "https://example.test/maps" }));
  assert.ok(reminder.html.includes(`href="${url}?answer=no"`) && reminder.html.includes("I can&#39;t make it"));
  assert.ok(reminder.html.includes(`href="${url}"`));
});

test("a changed dinner says what it was before", async () => {
  const later = email.momentWhen("2027-01-10T01:30:00Z", "America/Chicago");
  const sent = await capture(() => email.sendChanged(to, { club, place, when: later, before: { when: booked, placeName: "Little Harbor" }, changedBy: "Maya", partySize: 4, url }));
  assert.equal(sent.subject, "Changed: Little Harbor, Sat, Jan 9 at 7:30 PM");
  assert.ok(sent.html.includes("It was Friday, Jan 8, 7:30 PM."));
  assert.ok(!sent.html.includes("7:30 PM at Little Harbor"), "the place didn't change, so it isn't mentioned");

  const moved = await capture(() => email.sendChanged(to, { club, place: { name: "Casa Nopal", address: null }, when: booked, before: { when: booked, placeName: "Little Harbor" }, changedBy: null, partySize: 4, url }));
  assert.ok(moved.html.includes("It was at Little Harbor."));

  // Nothing booked or picked yet, only the night moved
  const early = await capture(() => email.sendChanged(to, { club, place: null, when: email.dayWhen("2027-01-09"), before: { when: night, placeName: null }, changedBy: "Maya", partySize: null, url }));
  assert.equal(early.subject, "Changed: Ramen Rats, Sat, Jan 9");
  assert.ok(early.html.includes("It was Friday, Jan 8."));
});
