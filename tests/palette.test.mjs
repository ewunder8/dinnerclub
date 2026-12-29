import test from "node:test";
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";

// Keeps the old colors from creeping back. Each rule: name, what to look for, and
// (file, line) => true for the places it's allowed.
const RULES = [
  ["gold is only for the logo, the one-off card and stars", /citrus/,
    (file, line) => !line.replace(/(?<![\w:-])text-citrus(?![\w/-])/g, "").includes("citrus")
      || (file === "app/dashboard/page.tsx" && /(?<![\w:-])bg-citrus(?![\w/-])/.test(line) && !/citrus-|citrus\//.test(line))
      || (file === "components/StarIcon.tsx" && line.includes("<Star"))],
  ["use yes, maybe or grey", /(?:green|amber|blue|purple|yellow|orange|emerald)-\d/],
  ["error text is red-700", /text-red-(?:400|500|600)/],
  ["red boxes and buttons are only for deleting", /(?:bg|border)-red-\d/,
    (file) => file.startsWith("app/clubs/[id]/settings/")],
  ["pages are white", /min-h-screen[^"]*bg-snow|bg-snow[^"]*min-h-screen/],
  ["club cards use cardPaint(), not the plain color", /background(?:Color)?: *[^,}]*\.card\b/],
  ["no one-off colors", /(?:backgroundColor|background): *"/],
];
const SKIP = ["app/icon.tsx", "app/apple-icon.tsx"];

const lines = globSync("{app,components}/**/*.tsx")
  .filter((file) => !SKIP.includes(file))
  .sort()
  .flatMap((file) => readFileSync(file, "utf8").split("\n").map((line, i) => ({ file, line, at: `${file}:${i + 1}` })));

for (const [name, pattern, allowed] of RULES) {
  test(name, () => {
    const found = lines
      .filter(({ file, line }) => pattern.test(line) && !allowed?.(file, line))
      .map(({ at, line }) => `${at} ${line.trim()}`);
    assert.deepEqual(found, []);
  });
}
