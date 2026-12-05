"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var artists = require("../artists-now.js");

function canonicalName(value) {
  return value.toLocaleLowerCase().replace(/^the\s+/, "")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

test("NOW catalogue exports at least 200 canonical artists", function () {
  var ids = new Set(artists.map(function getId(artist) { return artist.id; }));
  var names = new Set(artists.map(function getName(artist) {
    return canonicalName(artist.name);
  }));

  assert.ok(Array.isArray(artists));
  assert.ok(artists.length >= 200);
  assert.equal(ids.size, artists.length);
  assert.equal(names.size, artists.length);
});

test("every NOW artist has the established catalogue structure", function () {
  artists.forEach(function validateArtist(artist) {
    assert.match(artist.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(artist.name);
    assert.ok(["solo", "group"].includes(artist.type));
    assert.ok(artist.country);
    assert.ok(Array.isArray(artist.genres) && artist.genres.length > 0);
    assert.ok(Array.isArray(artist.relevantYears));
    assert.ok(artist.relevantYears.every(function isValidYear(year) {
      return Number.isInteger(year) && year >= 2010;
    }));
    assert.ok(artist.relevantYears.some(function isCurrent(year) {
      return year >= 2010;
    }));
    assert.ok(artist.source);
  });
});
