import test from "node:test";
import assert from "node:assert/strict";
import { beliName, beliProfileUrl, cleanProfile, dinnerSentence, favorites, usualPicks } from "../lib/profile.ts";

const now = { avatarUrl: "https://lh3.googleusercontent.com/me", photoFolder: "https://x.supabase.co/storage/v1/object/public/avatars/u1/" };
const input = { name: "  Alex   Chen ", city: " Chicago ", beli: "@alexeats", needs: ["Vegan", "Rocks"], showNeeds: false, avatarUrl: "🍕" };

test("a profile is tidied before it's saved", () => {
  assert.deepEqual(cleanProfile(input, now).profile, {
    name: "Alex Chen", city: "Chicago", beli_username: "alexeats", dietary_restrictions: ["Vegan"], dietary_public: false, avatar_url: "🍕",
  });
  assert.match(cleanProfile({ ...input, name: " " }, now).error, /name/);
  assert.equal(cleanProfile({ ...input, city: "", beli: "" }, now).profile.city, null);
  assert.equal(cleanProfile({ ...input, name: "x".repeat(200) }, now).profile.name.length, 80);
});

test("a face is one of ours, their own photo, or the one they had", () => {
  const face = (avatarUrl) => cleanProfile({ ...input, avatarUrl }, now).profile.avatar_url;
  assert.equal(face(null), null);
  assert.equal(face(now.avatarUrl), now.avatarUrl);
  assert.equal(face(`${now.photoFolder}avatar.jpg?v=1`), `${now.photoFolder}avatar.jpg?v=1`);
  assert.equal(face("https://evil.example/track.gif"), now.avatarUrl);
  assert.equal(face("<b>"), now.avatarUrl);
});

test("a Beli name can be typed, or pasted as a link", () => {
  assert.equal(beliName("alex.eats"), "alex.eats");
  assert.equal(beliName("https://beliapp.co/app/alexeats?x=1"), "alexeats");
  assert.equal(beliName(" @alex eats/ "), "alexeats");
  assert.equal(beliProfileUrl("alexeats"), "https://beliapp.co/app/alexeats");
});

test("your sentence", () => {
  const say = (o) => dinnerSentence({ mine: true, name: "Alex", clubDinners: 0, oneOffs: 0, clubs: 0, together: 0, ...o });
  assert.equal(say({}), "Your first dinner will show up here.");
  assert.equal(say({ clubDinners: 7, clubs: 3 }), "You've been to 7 dinners with 3 clubs.");
  assert.equal(say({ clubDinners: 1, clubs: 1 }), "You've been to 1 dinner with 1 club.");
  assert.equal(say({ oneOffs: 2 }), "You've been to 2 one-off dinners.");
  assert.equal(say({ clubDinners: 5, clubs: 2, oneOffs: 1 }), "You've been to 5 dinners with 2 clubs, and 1 one-off.");
});

test("a friend's sentence only counts what you share", () => {
  const say = (o) => dinnerSentence({ mine: false, name: "Maya", clubDinners: 0, oneOffs: 0, clubs: 1, together: 0, ...o });
  assert.equal(say({ together: 6, clubDinners: 9 }), "You've had 6 dinners together. Maya has been to 9 with the club you share.");
  assert.equal(say({ together: 1, clubDinners: 1 }), "You've had 1 dinner together.");
  assert.equal(say({ clubDinners: 2, clubs: 2 }), "You haven't had dinner together yet. Maya has been to 2 with the clubs you share.");
  assert.equal(say({}), "You haven't had dinner together yet.");
});

test("favorites are places they rated 4 or 5, each once, best first", () => {
  const rated = (placeId, score, at) => ({ placeId, name: placeId, score, at });
  assert.deepEqual(
    favorites([rated("a", 4, "2026-01-01"), rated("b", 5, "2026-01-02"), rated("c", 2, "2026-01-03"), rated("d", 5, "2026-01-04"), rated("b", 3, "2026-01-05")]).map((f) => [f.placeId, f.score]),
    [["d", 5], ["a", 4]],
  );
  assert.equal(favorites(Array.from({ length: 9 }, (_, i) => rated(`p${i}`, 5, `2026-01-0${i + 1}`))).length, 4);
});

test("usual picks: the kinds of food they pick most, and the price", () => {
  const place = (type, price_level) => ({ types: [type], price_level });
  assert.deepEqual(usualPicks([place("pizza_restaurant", 2), place("mexican_restaurant", 1), place("mexican_restaurant", 2), place("establishment", null)]), ["Mexican", "Pizza", "Usually $$"]);
  assert.deepEqual(usualPicks([]), []);
});
