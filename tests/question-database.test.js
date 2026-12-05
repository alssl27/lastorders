"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var fs = require("node:fs");
var path = require("node:path");
var vm = require("node:vm");
var DatabaseSync = require("node:sqlite").DatabaseSync;
var builder = require("../scripts/build-question-database.js");
var openBank = require("../question-bank-adapter.js").openBank;

test("SQLite holds all supplied questions and separate answers", function (context) {
  var database = new DatabaseSync(builder.databasePath, { readOnly: true });
  context.after(function close() { database.close(); });
  var report = builder.inspectDatabase(database, builder.loadSourceRecords());
  assert.equal(report.valid, true);
  assert.equal(report.totalQuestions, 800);
  assert.equal(report.answerCount, 800);
  assert.deepEqual(Object.values(report.questionsByEra), [136, 136, 132, 132, 132, 132]);
  assert.deepEqual(report.sourceMismatches, []);
});

test("the player bank excludes held rows and only reveals an answer after play", function (context) {
  var bank = openBank();
  assert.ok(bank);
  context.after(function close() { bank.close(); });
  var rounds = bank.getRounds();
  assert.equal(rounds.length, 6);
  var questions = rounds.flatMap(function flatten(round) { return round.questions; });
  assert.ok(questions.some(function first(question) { return question.id === "existing-001"; }));
  assert.ok(!questions.some(function held(question) {
    return ["existing-026", "existing-098", "existing-659"].includes(question.id);
  }));
  assert.ok(questions.every(function isPublic(question) {
    return !Object.hasOwn(question, "answer") && !Object.hasOwn(question, "explanation");
  }));
  assert.equal(bank.startQuestion("existing-098"), null);

  var token = bank.startQuestion("existing-001").token;
  assert.equal(bank.answerQuestion(token, null).status, 409);
  assert.equal(bank.answerQuestion(token, "Made-up choice").status, 400);
  var correct = bank.answerQuestion(token, "The Beatles");
  assert.equal(correct.status, 200);
  assert.equal(correct.body.isCorrect, true);
  assert.equal(correct.body.answer, "The Beatles");
});

test("the offline bank matches the six playable eras and keeps the answer key separate", function (context) {
  var bank = openBank();
  var database = new DatabaseSync(builder.databasePath, { readOnly: true });
  context.after(function close() { bank.close(); database.close(); });

  var dataDirectory = path.dirname(builder.databasePath);
  var offline = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(dataDirectory, "offline-questions.js"), "utf8"), offline);
  var rounds = JSON.parse(JSON.stringify(offline.window.LastOrdersOfflineRounds));
  var expected = bank.getRounds(function sortChoices(options) { return options.sort(); });
  assert.deepEqual(rounds, expected);
  assert.deepEqual(rounds.map(function getId(round) { return round.id; }),
    ["sixties", "seventies", "eighties", "nineties", "noughties", "now"]);
  assert.equal(offline.window.LastOrdersOfflineAnswers, undefined);

  vm.runInNewContext(fs.readFileSync(path.join(dataDirectory, "offline-answers.js"), "utf8"), offline);
  var answers = JSON.parse(JSON.stringify(offline.window.LastOrdersOfflineAnswers));
  var getAnswer = database.prepare("SELECT correct_answer AS answer, explanation FROM answers WHERE question_id = ?");
  var questions = rounds.flatMap(function allQuestions(round) { return round.questions; });
  assert.equal(Object.keys(answers).length, questions.length);
  questions.forEach(function checkAnswer(question) {
    assert.deepEqual(answers[question.id], { ...getAnswer.get(question.id) });
  });
});

test("answer tickets use the original deadline and retain the first submitted result", function (context) {
  var bank = openBank();
  context.after(function close() { bank.close(); });
  var now = Date.now();
  context.mock.method(Date, "now", function clock() { return now; });

  var opened = bank.startQuestion("existing-001");
  assert.equal(opened.issuedAt, now);
  assert.equal(opened.durationMs, 20000);
  var answered = opened.token;
  var unanswered = bank.startQuestion("existing-001").token;
  now += 16500;
  var first = bank.answerQuestion(answered, "The Beatles");
  assert.equal(first.body.isCorrect, true);
  assert.equal(first.body.secondsLeft, 4);
  var premature = bank.answerQuestion(unanswered, null);
  assert.equal(premature.status, 409);
  assert.equal(premature.body.remainingMs, 3500);

  now += 3500;
  assert.deepEqual(bank.answerQuestion(answered, null), first);
  var expired = bank.answerQuestion(unanswered, "The Beatles");
  assert.equal(expired.body.timedOut, true);
  assert.equal(expired.body.isCorrect, false);
  assert.equal(expired.body.secondsLeft, 0);
});
