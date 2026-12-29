import test from "node:test";
import assert from "node:assert/strict";
import { CANCELLED, CLUB_COLORS, cardPaint, clubColors } from "../lib/club-colors.ts";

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

/** The color part of the way (0 to 1) from one end of a card's blend to the other */
const between = ([from, to], part) => "#" + [1, 3, 5].map((i) => {
  const [a, b] = [from, to].map((hex) => parseInt(hex.slice(i, i + 2), 16));
  return Math.round(a + (b - a) * part).toString(16).padStart(2, "0");
}).join("");

test("text is easy to read everywhere on a card's blend", () => {
  for (const c of [...Object.values(CLUB_COLORS), clubColors(CANCELLED)])
    for (let part = 0; part <= 1; part += 0.05)
      for (const text of [c.text, c.smallText]) {
        const behind = between(c.blend, part);
        assert.ok(contrast(text, behind) >= 4.5, `${c.name} ${text} on ${behind}: ${contrast(text, behind).toFixed(2)}`);
      }
});

test("each club color blends into a second one, and a cancelled card stays plain", () => {
  for (const c of Object.values(CLUB_COLORS)) assert.notEqual(c.blend[0], c.blend[1], c.name);
  const grey = clubColors(CANCELLED);
  assert.deepEqual(grey.blend, [grey.card, grey.card]);
  assert.equal(cardPaint("plum"), `linear-gradient(145deg, ${CLUB_COLORS.plum.blend.join(", ")})`);
  assert.equal(cardPaint("teal"), cardPaint("gold"));
});

test("text is easy to read on the plain color too, for emails that can't show a blend", () => {
  for (const c of Object.values(CLUB_COLORS))
    for (const [a, b] of [[c.text, c.card], [c.smallText, c.card], [c.faceText, c.face]])
      assert.ok(contrast(a, b) >= 4.5, `${c.name} ${a} on ${b}`);
});

test("a cancelled dinner's card is grey, and isn't a color a club can pick", () => {
  assert.equal(clubColors(CANCELLED).card, "#e3e5ec");
  assert.ok(!Object.hasOwn(CLUB_COLORS, CANCELLED));
});
