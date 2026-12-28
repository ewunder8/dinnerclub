import test from "node:test";
import assert from "node:assert/strict";
import { googleMapsUrl, safeBeliUrl } from "../lib/place-links.ts";

test("Google Maps links open the exact restaurant", () => {
  assert.equal(googleMapsUrl("Bob & Ann's", "ChIJ_1"),
    "https://www.google.com/maps/search/?api=1&query=Bob%20%26%20Ann's&query_place_id=ChIJ_1");
});

test("only real Beli addresses count as Beli links", () => {
  assert.equal(safeBeliUrl("https://beliapp.co/r/1"), "https://beliapp.co/r/1");
  assert.equal(safeBeliUrl("https://beliapp.com/restaurant/1"), "https://beliapp.com/restaurant/1");
  for (const bad of [null, "", "nonsense", "https://evil.com", "http://beliapp.co/r/1", "javascript:alert(1)",
    "https://beliapp.co.evil.com/r/1", "https://beliapp.co@evil.com/r/1"]) {
    assert.equal(safeBeliUrl(bad), null);
  }
});
