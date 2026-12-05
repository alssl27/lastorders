"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var artists = require("../artists-70s.js");

test("1970s catalogue has at least 200 canonical artists", function () {
  var ids = new Set(artists.map(function getId(artist) { return artist.id; }));
  var names = new Set(artists.map(function getName(artist) {
    return artist.name.toLocaleLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();
  }));

  assert.ok(artists.length >= 200);
  assert.equal(ids.size, artists.length);
  assert.equal(names.size, artists.length);
});

test("every 1970s artist has stable metadata and relevant activity", function () {
  artists.forEach(function validateArtist(artist) {
    assert.match(artist.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(artist.name);
    assert.ok(["solo", "group"].includes(artist.type));
    assert.ok(artist.country);
    assert.ok(Array.isArray(artist.genres) && artist.genres.length > 0);
    assert.ok(artist.relevantYears.some(function isSeventies(year) {
      return year >= 1970 && year <= 1979;
    }));
    assert.ok(artist.source);
  });
});
