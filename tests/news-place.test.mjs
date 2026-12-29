import test from "node:test";
import assert from "node:assert/strict";
import { afterLookup, guessPlace, matchingPlaces } from "../lib/news-place.ts";

const guesses = {
  // The name comes first, then what it did
  "Copper Lantern Opens Friday in Logan Square": "Copper Lantern",
  "Heron Is a Quiet Triumph": "Heron",
  "Two Tides Brings Raw Oysters to Pilsen": "Two Tides",
  "All Good Is the City’s Newest Star": "All Good",
  "Bar Lumen, a Wine Spot From a Sommelier, Opens Wednesday": "Bar Lumen",
  "Pine & Ash, Chicago's Oldest Diner, Celebrates 50 Years": "Pine & Ash",
  "Café Olmo Combines Italian and Creole": "Café Olmo",
  // What belongs to it
  "Marigold’s Famous Chocolate Cake Gets a Makeover": "Marigold",
  "Little Harbor's Vegan Tasting Menu Draws From History": "Little Harbor",
  "How Fennel’s Panisse Became a Legend": "Fennel",
  // "at" and "about"
  "A Day Inside the Pasta Room at Saltwell, Where It All Starts": "Saltwell",
  "Corn Takes Center Stage at Milpa’s New Tasting Menu": "Milpa",
  "How Memory Meets Technique at Small Boat, in Five Dishes": "Small Boat",
  "What to Order at Blue Door Dumplings": "Blue Door Dumplings",
  "All About Bar Ceniza, a Sultry Evening Spot": "Bar Ceniza",
  "Everything You Need to Know About Starline Grill, the Restaurant in the Museum": "Starline Grill",
};
for (const [headline, name] of Object.entries(guesses)) {
  test(`guesses ${name}: ${headline}`, () => assert.equal(guessPlace(headline), name));
}

const unsure = [
  // Lists
  "The Best Places to Eat in the West Loop", "Chicago’s Best Gluten-Free Restaurants", "The 12 Best Slices in the City, Mapped", "Where to Eat When It’s Freezing",
  "The Resy Guide to Hotel Restaurants", "29 New York Bars With Great Cocktails", "Nine Destination-Worthy Burgers Across Chicago", "All the New Restaurant Openings to Know",
  "Five Patios That Stay Open All Winter",
  // No name, or it isn't clear which words are the name
  "A New Indian Restaurant Is Opening in NYC", "An Upscale Food Hall Brings Eight Counters Under One Roof", "Why This Winery Restaurant Is Worth the Trek",
  "One of New York’s Pioneering Restaurants Opens Again", "Chicago’s Support Is Unwavering", "Tokyo’s Acclaimed Sushi Bar Makes Its Debut",
  "What Restaurants Need Most From City Hall", "There’s Always Room at the Table", "Meet the Baker Behind the Longest Line", "10 Years In, the Burger Still Draws Crowds",
  // Nobody can eat there any more
  "Heron Closes After a Decade", "Copper Lantern Is Closing for Good", "Bar Lumen, a Neighborhood Favorite, Shutters",
  "", "   ",
];
for (const headline of unsure) test(`doesn't guess: ${headline}`, () => assert.equal(guessPlace(headline), null));

const place = (name, id = name) => ({ place_id: id, name, address: null });
const names = (guess, ...found) => matchingPlaces(guess, found.map((name) => place(name))).map((p) => p.name);

test("only places with that name count", () => {
  assert.deepEqual(names("Pars Cove", "Pars Cove Persian Cuisine", "Cove Bar", "Reza's"), ["Pars Cove Persian Cuisine"]);
  assert.deepEqual(names("Little Fish Melrose Hill", "Little Fish", "Big Fish"), ["Little Fish"]);
  assert.deepEqual(names("Café Olmo", "Cafe Olmo"), ["Cafe Olmo"]);
  assert.deepEqual(names("Jake’s Place", "Jake's Place"), ["Jake's Place"]);
  assert.deepEqual(names("The Loyalist", "Loyalist"), ["Loyalist"]);
  assert.deepEqual(names("Pine & Ash", "Pine and Ash"), ["Pine and Ash"]);
});

test("a short name on its own has to be the whole name", () => {
  assert.deepEqual(names("King", "King", "King Kong Burgers", "Burger King"), ["King"]);
  assert.deepEqual(names("Heron", "Heron Restaurant", "Heron Hill Tavern"), ["Heron Restaurant"]);
  assert.deepEqual(names("Monteverde", "Monteverde Restaurant & Pastificio"), ["Monteverde Restaurant & Pastificio"]);
});

test("words that every place uses don't make a match", () => {
  assert.deepEqual(names("The Bar", "The Bar Below", "The"), []);
  assert.deepEqual(names("Bar Lumen", "Bar", "Bar Luna"), []);
});

test("what comes back decides the screen", () => {
  const found = (n) => Array.from({ length: n }, (_, i) => place("Casa Nopal", `n${i}`));
  assert.equal(afterLookup(found(0)), "find");
  assert.equal(afterLookup(found(1)), "clubs");
  assert.equal(afterLookup(found(2)), "which");
  assert.equal(afterLookup(found(3)), "which");
  assert.equal(afterLookup(found(4)), "find");
});
