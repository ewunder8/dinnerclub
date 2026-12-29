import test from "node:test";
import assert from "node:assert/strict";
import { googleMapsUrl, safeBeliUrl, directionsUrl, safeWebUrl } from "../lib/place-links.ts";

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

test("directions go to the exact place, whatever its name", () => {
  assert.equal(
    directionsUrl("Tom & Jerry's", "abc 1"),
    "https://www.google.com/maps/dir/?api=1&destination=Tom%20%26%20Jerry's&destination_place_id=abc%201"
  );
});

test("a restaurant's website only opens as a web page", () => {
  assert.equal(safeWebUrl("https://littleharbor.example/book?x=1"), "https://littleharbor.example/book?x=1");
  assert.equal(safeWebUrl("http://littleharbor.example"), "http://littleharbor.example/");
  for (const bad of ["javascript:alert(1)", "data:text/html,hi", "littleharbor", "", null]) assert.equal(safeWebUrl(bad), null);
});
