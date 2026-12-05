"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var QuizCore = require("../quiz-core.js");

require("../questions.js");

test("team validation requires two complete, unique names", function () {
  assert.equal(QuizCore.validateTeamNames(["Only One", ""]).valid, false);
  assert.equal(QuizCore.validateTeamNames(["The B-Sides", "the b-sides"]).valid, false);
  assert.equal(QuizCore.validateTeamNames(["  The Riffs  ", "Vinyl   Junkies"]).valid, true);
  assert.deepEqual(
    QuizCore.validateTeamNames(["  The Riffs  ", "Vinyl   Junkies"]).names,
    ["The Riffs", "Vinyl Junkies"]
  );
});

test("score awards a base score plus a time bonus", function () {
  assert.equal(QuizCore.calculateScore(20), 200);
  assert.equal(QuizCore.calculateScore(8), 140);
  assert.equal(QuizCore.calculateScore(-4), 100);
});

test("a correct answer is credited once to the quizmaster's chosen player", function () {
  var first = { id: "one", score: 10, correct: 0, attempts: 1 };
  var selected = { id: "two", score: 50, correct: 1, attempts: 2 };
  var answer = { isCorrect: true, points: QuizCore.calculateScore(8), awardedTeamId: null };

  assert.equal(QuizCore.awardCorrectAnswer(answer, undefined), false);
  assert.equal(QuizCore.awardCorrectAnswer(answer, selected), true);
  assert.equal(QuizCore.awardCorrectAnswer(answer, first), false);
  assert.equal(QuizCore.awardCorrectAnswer(answer, selected), false);
  assert.equal(answer.awardedTeamId, selected.id);
  assert.deepEqual(first, { id: "one", score: 10, correct: 0, attempts: 1 });
  assert.deepEqual(selected, { id: "two", score: 190, correct: 2, attempts: 3 });
});

test("wrong answers and timeouts cannot be awarded points", function () {
  var player = { id: "one", score: 0, correct: 0, attempts: 0 };
  assert.equal(QuizCore.awardCorrectAnswer({ isCorrect: false, points: 100 }, player), false);
  assert.equal(QuizCore.awardCorrectAnswer({ isCorrect: true, timedOut: true, points: 100 }, player), false);
  assert.equal(player.score, 0);
});

test("shuffle does not mutate its input", function () {
  var source = ["a", "b", "c", "d"];
  var result = QuizCore.shuffle(source, function () { return 0.25; });
  assert.deepEqual(source, ["a", "b", "c", "d"]);
  assert.equal(result.length, source.length);
  assert.deepEqual(result.slice().sort(), source.slice().sort());
});

test("quiz builder randomly selects 50 questions per round without repeating ids", function () {
  var quiz = QuizCore.buildQuizRounds(globalThis.QUESTION_ROUNDS, 50, function () { return 0.42; });
  var ids = quiz.flatMap(function (round) {
    assert.equal(round.questions.length, 50);
    return round.questions.map(function (question) {
      assert.equal(question.options.includes(question.answer), true);
      return question.id;
    });
  });

  assert.equal(quiz.length, 7);
  assert.equal(ids.length, 350);
  assert.equal(new Set(ids).size, ids.length);
});

test("the source bank has 500 unique ids, unique wording and valid answer options", function () {
  var ids = [];
  var wording = [];
  globalThis.QUESTION_ROUNDS.forEach(function (round) {
    round.questions.forEach(function (question) {
      ids.push(question.id);
      wording.push(question.question.trim().toLocaleLowerCase());
      assert.equal(question.options.length, 4);
      assert.equal(new Set(question.options).size, 4);
      assert.equal(question.options.includes(question.answer), true);
    });
  });
  assert.equal(ids.length, 500);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(wording).size, wording.length);
});

test("different random values produce different question selections", function () {
  var firstGame = QuizCore.buildQuizRounds(globalThis.QUESTION_ROUNDS, 5, function () { return 0.1; });
  var secondGame = QuizCore.buildQuizRounds(globalThis.QUESTION_ROUNDS, 5, function () { return 0.9; });
  var firstIds = firstGame.flatMap(function (round) { return round.questions.map(function (question) { return question.id; }); });
  var secondIds = secondGame.flatMap(function (round) { return round.questions.map(function (question) { return question.id; }); });
  assert.notDeepEqual(firstIds, secondIds);
});

test("leaderboard ranks score first and returns joint winners", function () {
  var teams = [
    { name: "Bravo", score: 400, correct: 2 },
    { name: "Alpha", score: 400, correct: 3 },
    { name: "Charlie", score: 200, correct: 4 }
  ];
  assert.equal(QuizCore.rankTeams(teams)[0].name, "Alpha");
  assert.deepEqual(
    QuizCore.getWinners(teams).map(function (team) { return team.name; }),
    ["Alpha", "Bravo"]
  );
});
