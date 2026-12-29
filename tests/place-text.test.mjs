import test from "node:test";
import assert from "node:assert/strict";
import { extractCuisineFromTypes, placeDetails, placeLine, shortAddress } from "../lib/place-text.ts";
import { cleanBeliUrl } from "../lib/place-links.ts";

test("addresses drop the state, zip and country", () => {
  assert.equal(shortAddress("1500 West Wabansia Avenue, Suite 200, Chicago, IL 60642, USA"), "1500 West Wabansia Avenue, Suite 200, Chicago");
  assert.equal(shortAddress("8 Union St, Austin, TX, USA"), "8 Union St, Austin");
  assert.equal(shortAddress("14 Pier St"), "14 Pier St");
  assert.equal(shortAddress("10 Rue de Rivoli, 75004 Paris, France"), "10 Rue de Rivoli, 75004 Paris, France");
  assert.equal(shortAddress(null), null);
});

test("a place reads as its food, then where it is", () => {
  assert.equal(placeLine({ types: ["seafood_restaurant", "restaurant"], address: "14 Pier St, Chicago, IL 60642, USA" }), "Seafood, 14 Pier St, Chicago");
  assert.equal(placeLine({ types: ["restaurant"], address: "14 Pier St" }), "14 Pier St");
  assert.equal(placeLine({ types: null, address: null }), "");
  assert.equal(extractCuisineFromTypes(["seafood_restaurant"]), "Seafood");
});

test("price and rating show only when known", () => {
  assert.equal(placeDetails({ types: ["seafood_restaurant"], price_level: 3, rating: 4.6 }), "Seafood, $$$, rated 4.6");
  assert.equal(placeDetails({ types: ["seafood_restaurant"], price_level: null, rating: null }), "Seafood");
  assert.equal(placeDetails({ types: null, price_level: 2, rating: 4 }), "$$, rated 4");
});

test("a pasted Beli link is tidied, and anything else is refused", () => {
  assert.equal(cleanBeliUrl("  https://beliapp.co/app/x?utm=1#top "), "https://beliapp.co/app/x");
  assert.equal(cleanBeliUrl("beliapp.co/app/x"), "https://beliapp.co/app/x");
  assert.equal(cleanBeliUrl("https://beliapp.com/app/x"), "https://beliapp.com/app/x");
  for (const bad of ["", "https://evil.com/beliapp.co", "javascript:alert(1)", "http://beliapp.co/x", "https://beliapp.co"]) {
    assert.equal(cleanBeliUrl(bad), null, bad);
  }
});
