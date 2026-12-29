import test from "node:test";
import assert from "node:assert/strict";
import { CANCELLED, CLUB_COLORS, clubColors } from "../lib/club-colors.ts";

const channel = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

test("unknown colors show as gold", () => {
  for (const c of [null, undefined, "", "teal", "constructor", "Gold"]) assert.equal(clubColors(c), CLUB_COLORS.gold);
});

test("each club color has a name to read out", () => {
  assert.deepEqual(Object.values(CLUB_COLORS).map((c) => c.name), ["Gold", "Tomato", "Olive", "Plum"]);
});

test("all club card text is easy to read", () => {
  for (const c of Object.values(CLUB_COLORS))
    for (const [a, b] of [[c.text, c.card], [c.smallText, c.card], [c.faceText, c.face]])
      assert.ok(contrast(a, b) >= 4.5, `${c.name} ${a} on ${b}`);
});

test("a cancelled dinner's card is grey, and isn't a color a club can pick", () => {
  assert.equal(clubColors(CANCELLED).card, "#e3e5ec");
  assert.ok(!Object.hasOwn(CLUB_COLORS, CANCELLED));
});
