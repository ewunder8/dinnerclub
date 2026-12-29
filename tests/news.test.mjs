import test from "node:test";
import assert from "node:assert/strict";
import { newsCity, newsCityName, newsCityNames, articlePicture, isRecent, leadFirst, pickHeadlines, plainText, storyAge, storyIntro, widerPicture } from "../lib/news.ts";

test("news is on for Chicago, New York and Los Angeles, however people write them", () => {
  for (const c of ["Chicago", " chicago ", "Chicago, IL", "Chicago IL", "Chicago, Illinois", "Chicago, IL, USA"]) assert.equal(newsCity(c), "chicago", c);
  for (const c of ["New York", "NYC", "New York City", "New York, NY", "New York, New York", "nyc, ny"]) assert.equal(newsCity(c), "new york", c);
  for (const c of ["Los Angeles", "LA", "L.A.", "Los Angeles, CA", "los angeles, california"]) assert.equal(newsCity(c), "los angeles", c);
});

test("news is off everywhere else", () => {
  for (const c of [null, undefined, "", "  ", "Boise", "Miami", "Portland, OR", "Washington DC", "Chicago Heights, IL",
    "West Chicago", "Los Angeles, TX", "Chicago, NY", "New", "IL", "constructor"]) {
    assert.equal(newsCity(c), null, String(c));
  }
});

test("each news city has a proper name to show", () => {
  assert.equal(newsCityName("chicago"), "Chicago");
  assert.equal(newsCityName("new york"), "New York");
  assert.equal(newsCityName("los angeles"), "Los Angeles");
  assert.equal(newsCityNames(), "Chicago, New York and Los Angeles");
});

test("the first picture inside an article is used, in a small size", () => {
  const html = '<p>Hi</p><img alt="x" src="https://platform.ny.eater.com/a.jpg?quality=90&#038;strip=all" /><img src="https://platform.ny.eater.com/b.jpg">';
  const url = new URL(articlePicture({ html }));
  assert.equal(url.origin + url.pathname, "https://platform.ny.eater.com/a.jpg");
  assert.equal(url.searchParams.get("w"), "400");
  assert.equal(url.searchParams.get("quality"), "90");
});

test("Block Club pictures come in a small size too", () => {
  const url = new URL(articlePicture({ html: '<img width="1024" src="https://i0.wp.com/bcc.s3.amazonaws.com/a.jpg?fit=1024%2C682&amp;ssl=1">' }));
  assert.equal(url.searchParams.get("w"), "400");
  assert.equal(url.searchParams.get("fit"), null);
  assert.equal(url.searchParams.get("ssl"), "1");
});

test("a separate picture wins over one inside the article", () => {
  const html = '<img src="https://example.com/a.jpg">';
  assert.equal(articlePicture({ attached: [undefined, { url: "https://example.com/m.jpg" }], html }), "https://example.com/m.jpg");
  assert.equal(articlePicture({ attached: [{ url: "https://example.com/m.jpg", type: "image/jpeg", medium: "image" }], html }), "https://example.com/m.jpg");
  assert.equal(articlePicture({ attached: [{ url: "http://example.com/m.jpg" }], html }), "https://example.com/a.jpg");
});

test("attached sound and video aren't pictures", () => {
  // Real case: Block Club linked the Instagram account "sentido.wav", so its feed called the page a sound file
  const html = '<img src="https://example.com/a.jpg">';
  assert.equal(articlePicture({ attached: [{ url: "https://www.instagram.com/sentido.wav/?hl=en", type: "audio/wav" }], html }), "https://example.com/a.jpg");
  assert.equal(articlePicture({ attached: [{ url: "https://example.com/v.mp4", medium: "video" }] }), null);
});

test("tiny, unsafe and broken pictures are skipped", () => {
  assert.equal(articlePicture({ html: '<img width="1" src="https://example.com/pixel.gif"><img width="800" src="https://example.com/a.jpg">' }), "https://example.com/a.jpg");
  assert.equal(articlePicture({ html: '<img data-src="https://example.com/lazy.jpg" src=""><img src=\'https://example.com/a.jpg\'>' }), "https://example.com/a.jpg");
  for (const html of [undefined, null, "", "<p>No picture</p>", '<img src="http://example.com/a.jpg">', '<img src="data:image/png;base64,AA">',
    '<img src="javascript:alert(1)">', '<img src="/a.jpg">', "<img>"]) {
    assert.equal(articlePicture({ html }), null, String(html));
  }
});

test("lookalike hosts aren't treated as Eater", () => {
  assert.equal(articlePicture({ attached: [{ url: "https://eater.com.evil.com/a.jpg" }] }), "https://eater.com.evil.com/a.jpg");
});

test("stories older than 60 days, or without a date, are hidden", () => {
  const now = new Date("2026-12-28T12:00:00Z");
  assert.equal(isRecent("2026-12-28T00:00:00Z", now), true);
  assert.equal(isRecent("2026-10-30T12:00:00Z", now), true);
  assert.equal(isRecent("2026-10-28T12:00:00Z", now), false);
  assert.equal(isRecent(null, now), false);
  assert.equal(isRecent("not a date", now), false);
});

test("the dashboard's headlines: newest with a picture first, then without, from the last 14 days", () => {
  const now = new Date("2026-12-29T12:00:00Z");
  const story = (title, publishedAt, imageUrl = null) => ({ title, publishedAt, imageUrl });
  const stories = [
    story("today, no picture", "2026-12-29T08:00:00Z"),
    story("old, picture", "2026-12-10T08:00:00Z", "x.jpg"),
    story("yesterday, picture", "2026-12-28T08:00:00Z", "y.jpg"),
    story("last week, picture", "2026-12-22T08:00:00Z", "z.jpg"),
    story("no date", null, "n.jpg"),
  ];
  assert.deepEqual(pickHeadlines(stories, 3, now).map((s) => s.title), ["yesterday, picture", "last week, picture", "today, no picture"]);
  assert.equal(pickHeadlines(stories, 1, now).length, 1);
  assert.deepEqual(pickHeadlines([], 3, now), []);
});

test("stories say when they came out in plain words", () => {
  const now = new Date("2026-12-29T12:00:00Z");
  assert.equal(storyAge("2026-12-29T08:00:00Z", now), "today");
  assert.equal(storyAge("2026-12-28T08:00:00Z", now), "yesterday");
  assert.equal(storyAge("2026-12-25T08:00:00Z", now), "4 days ago");
  assert.equal(storyAge("2026-12-10T08:00:00Z", now), "Dec 10");
  assert.equal(storyAge(null, now), null);
});

test("the lead story's picture is asked for in a bigger size", () => {
  assert.equal(new URL(widerPicture("https://platform.ny.eater.com/a.jpg?quality=90&w=400")).searchParams.get("w"), "1000");
  assert.equal(widerPicture("https://example.com/a.jpg"), "https://example.com/a.jpg");
});

test("the lead is the newest with a picture, and the rest stay in order", () => {
  const story = (url, imageUrl) => ({ url, imageUrl });
  const [a, b, c] = [story("a", null), story("b", "x"), story("c", "y")];
  assert.deepEqual(leadFirst([a, b, c]), { lead: b, rest: [a, c] });
  assert.deepEqual(leadFirst([a]), { lead: a, rest: [] });
  assert.deepEqual(leadFirst([]), { lead: null, rest: [] });
});

test("headlines never show code for an apostrophe", () => {
  assert.equal(plainText("New Year&#8217;s Eve &amp; You &#x2014; &quot;Hi&quot;"), "New Year’s Eve & You — \"Hi\"");
  assert.equal(plainText("Tom &amp;amp; Co"), "Tom &amp; Co");
  assert.equal(plainText("&#99999999; ok"), "&#99999999; ok");
});

test("a story's first lines leave out the photo's caption and the feed's footer", () => {
  assert.equal(storyIntro('<figure><img src="https://example.com/a.jpg"><figcaption>People wait. | Getty Images</figcaption></figure>\n<p>It&#8217;s <em>cold</em>.</p><p>Eat soup.</p>'), "It’s cold. Eat soup.");
  assert.equal(storyIntro('<p>Bundle up&#8230;</p>\n<p>The post <a href="x">Cozy Spots</a> appeared first on <a href="y">Resy</a>.</p>'), "Bundle up…");
  assert.equal(storyIntro("A long year for restaurants [&#8230;]"), "A long year for restaurants…");
  assert.equal(storyIntro(null), "");
});

test("a story's first lines stop at a whole word", () => {
  const intro = storyIntro("noodles ".repeat(60));
  assert.ok(intro.length <= 201);
  assert.match(intro, /noodles…$/);
});
