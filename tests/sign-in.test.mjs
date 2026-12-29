import test from "node:test";
import assert from "node:assert/strict";
import { doorWords, inviteInPath, newPasswordProblem, signInProblem } from "../lib/sign-in.ts";
import { cleanSetup, setupStep } from "../lib/profile.ts";

test("finds the invite in every address an invite can send people back to", () => {
  const club = { kind: "club", token: "abc" }, dinner = { kind: "dinner", token: "abc", dinnerId: "d-1" }, oneOff = { kind: "one-off", token: "abc" };
  assert.deepEqual(inviteInPath("/join/abc"), club);
  assert.deepEqual(inviteInPath("/join/abc/complete"), club);
  assert.deepEqual(inviteInPath("/join/abc/complete?dinner=d-1&answers=x.y"), dinner);
  assert.deepEqual(inviteInPath("/join/abc/d-1"), dinner);
  assert.deepEqual(inviteInPath("/dinners/join/abc"), oneOff);
  assert.deepEqual(inviteInPath("/dinners/join/abc/complete?answer=yes"), oneOff);
  assert.deepEqual(inviteInPath("/onboarding?next=" + encodeURIComponent("/join/abc/complete?dinner=d-1")), dinner);
});

test("other addresses have no invite", () => {
  for (const path of ["/dashboard", "/", "/clubs/abc", "/join", "/join/", "/dinners/join/", "/dinners/abc", "/onboarding", "/join/%E0%A4%A", "/clubs/new?next=/join/abc"]) {
    assert.equal(inviteInPath(path), null, path);
  }
});

test("the door says why you're here", () => {
  const heading = (signup, invited, next) => doorWords({ signup, invited, next }).heading;
  assert.equal(heading(true, true, "/join/abc"), "Join the table");
  assert.equal(heading(true, false, "/clubs/new"), "Start your club");
  assert.equal(heading(true, false, "/dashboard"), "Make your account");
  assert.equal(heading(false, true, "/join/abc"), "Welcome back");
  assert.equal(doorWords({ signup: false, invited: false, next: "/dashboard" }).text, null);
});

test("sign-in problems say what to do", () => {
  const say = (code) => signInProblem({ code });
  assert.match(say("invalid_credentials"), /don't match/);
  assert.match(say("user_already_exists"), /Log in instead/);
  assert.match(say("over_email_send_rate_limit"), /Wait a minute/);
  assert.match(say("weak_password"), /longer/);
  assert.match(say("same_password"), /already/);
  assert.equal(say("strange"), "That didn't work. Check your connection, then try again.");
});

test("a new password needs 6 characters", () => {
  assert.equal(newPasswordProblem("12345"), "Use at least 6 characters.");
  assert.equal(newPasswordProblem("123456"), null);
});

const now = { googlePhoto: "https://lh3.example/me", photoFolder: "https://db/avatars/1/" };

test("setup saves a tidy name, a city and a face", () => {
  assert.deepEqual(cleanSetup({ name: "  Alex   Chen ", city: " Chicago ", face: "🍜" }, now), { profile: { name: "Alex Chen", city: "Chicago", avatar_url: "🍜" } });
});

test("setup needs a name and a city", () => {
  assert.ok(cleanSetup({ name: " ", city: "Chicago", face: null }, now).error);
  assert.ok(cleanSetup({ name: "Alex", city: "", face: null }, now).error);
});

test("a face is an emoji, their own photo, their Google photo or initials", () => {
  const face = (value) => cleanSetup({ name: "A", city: "B", face: value }, now).profile.avatar_url;
  assert.equal(face(null), null);
  assert.equal(face(now.googlePhoto), now.googlePhoto);
  assert.equal(face("https://db/avatars/1/avatar.png?v=1"), "https://db/avatars/1/avatar.png?v=1");
  assert.equal(face("https://evil.example/track.gif"), now.googlePhoto);
});

test("setup opens no further than what's been answered", () => {
  assert.equal(setupStep({ name: "", city: "" }), 1);
  assert.equal(setupStep({ name: " ", city: "Chicago" }), 1);
  assert.equal(setupStep({ name: "Alex", city: "" }), 2);
  assert.equal(setupStep({ name: "Alex", city: "Chicago" }), 3);
});
