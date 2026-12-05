"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var schema = require("../scripts/question-bank-utils.js");

function validQuestion(overrides) {
  return Object.assign({
    id: "new-1960s-001",
    era: "1960s",
    difficulty: "medium",
    category: "song",
    question: "Which group recorded the 1963 single She Loves You?",
    options: ["The Beatles", "The Rolling Stones", "The Kinks", "The Who"],
    answer: "The Beatles",
    explanation: "The Beatles released She Loves You as a single in 1963.",
    factKey: "song-artist|she-loves-you|the-beatles|1963",
    referenceYear: 1963,
    sourceStatus: "newly-generated",
    source: "Test fixture",
    verificationStatus: "verified"
  }, overrides || {});
}

test("accepts a complete canonical question record", function () {
  var report = schema.validateQuestionBank([validQuestion()], { requireFinalTotals: false });
  assert.equal(report.valid, true);
  assert.equal(report.totalQuestions, 1);
  assert.equal(report.questionsByEra["1960s"], 1);
});

test("rejects malformed answers, options, categories, difficulty, and era", function () {
  var report = schema.validateQuestionBank([validQuestion({
    era: "future",
    difficulty: "expert",
    category: "unknown",
    options: ["The Beatles", "The Beatles", "The Kinks"],
    answer: "Missing",
    referenceYear: 2050
  })], { requireFinalTotals: false });
  assert.equal(report.valid, false);
  assert.ok(report.errors.length >= 5);
});

test("detects duplicate IDs, wording, and semantic fact keys", function () {
  var first = validQuestion();
  var second = validQuestion();
  var report = schema.validateQuestionBank([first, second], { requireFinalTotals: false });
  assert.equal(report.valid, false);
  assert.equal(report.duplicateIds.length, 1);
  assert.equal(report.duplicateQuestionText.length, 1);
  assert.equal(report.duplicateFactKeys.length, 1);
});

test("detects a highly similar rewording across different eras", function () {
  var first = validQuestion();
  var second = validQuestion({
    id: "new-1970s-001",
    era: "1970s",
    question: "Which group recorded the single She Loves You in 1963?",
    factKey: "mistaken-different-key",
    referenceYear: 1970
  });
  var report = schema.validateQuestionBank([first, second], { requireFinalTotals: false });
  assert.equal(report.valid, false);
  assert.equal(report.potentialSemanticDuplicates.length, 1);
});

test("allows the same answer when questions test different facts", function () {
  var first = validQuestion();
  var second = validQuestion({
    id: "new-1960s-002",
    question: "Which group released the album Revolver in 1966?",
    explanation: "The Beatles released Revolver in August 1966.",
    factKey: "album-artist|revolver|the-beatles|1966",
    referenceYear: 1966
  });
  var report = schema.validateQuestionBank([first, second], { requireFinalTotals: false });
  assert.equal(report.valid, true);
  assert.equal(report.potentialSemanticDuplicates.length, 0);
});

test("reports questions explicitly marked for manual verification", function () {
  var report = schema.validateQuestionBank([
    validQuestion({ verificationStatus: "manual-review" })
  ], { requireFinalTotals: false });
  assert.deepEqual(report.manualVerification, ["new-1960s-001"]);
});

test("rejects a non-lyrics question that reveals its own answer", function () {
  var report = schema.validateQuestionBank([
    validQuestion({ question: "Which group called The Beatles recorded this song?" })
  ], { requireFinalTotals: false });
  assert.equal(report.valid, false);
  assert.deepEqual(report.answerLeaks, ["new-1960s-001"]);
});
