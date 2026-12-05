"use strict";

var fs = require("node:fs");
var path = require("node:path");
var crypto = require("node:crypto");
var shuffle = require("./quiz-core.js").shuffle;

var databasePath = path.join(__dirname, "data", "music-quiz.sqlite");
var eraRounds = [
  ["1960s", "sixties", "60s", "#ff7a59"],
  ["1970s", "seventies", "70s", "#ffc857"],
  ["1980s", "eighties", "80s", "#c8ff19"],
  ["1990s", "nineties", "90s", "#ff377f"],
  ["2000s", "noughties", "00s", "#ffbd1a"],
  ["2010s-2020s", "now", "Now", "#33e6ff"]
];
var QUESTION_DURATION_MS = 20000;
var TICKET_LIFETIME_MS = 10 * 60 * 1000;

function getQuestionWording(db) {
  if (!db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'question_wording'").get()) {
    return new Map();
  }
  var revisions = db.prepare("SELECT question_id, playable_text, evidence_url FROM question_wording").all();
  return new Map(revisions.map(function byId(revision) { return [revision.question_id, revision]; }));
}

function openBank() {
  if (!fs.existsSync(databasePath)) return null;
  var DatabaseSync = require("node:sqlite").DatabaseSync;
  var db = new DatabaseSync(databasePath, { readOnly: true });
  var tickets = new Map();
  var list = db.prepare("SELECT id, question_text, options_json, difficulty, category FROM questions " +
    "WHERE era = ? AND review_note IS NULL AND duplicate_of IS NULL ORDER BY id");
  var getOptions = db.prepare("SELECT options_json FROM questions " +
    "WHERE id = ? AND review_note IS NULL AND duplicate_of IS NULL");
  var getAnswer = db.prepare("SELECT correct_answer, explanation FROM answers WHERE question_id = ?");

  return {
    getRounds: function getRounds(orderOptions = shuffle) {
      var wording = getQuestionWording(db);
      return eraRounds.map(function getEra(eraRound) {
        var era = eraRound[0];
        return {
          id: eraRound[1], name: era.replace("s-", "s–"), shortName: eraRound[2], accent: eraRound[3],
          questions: list.all(era).map(function publicQuestion(row) {
            var revision = wording.get(row.id);
            return {
              id: row.id, question: revision ? revision.playable_text : row.question_text, difficulty: row.difficulty,
              category: row.category, options: orderOptions(JSON.parse(row.options_json))
            };
          })
        };
      }).filter(function hasQuestions(round) { return round.questions.length > 0; });
    },
    startQuestion: function startQuestion(id) {
      var question = getOptions.get(id);
      if (!question) return null;
      var now = Date.now();
      for (var [key, value] of tickets) {
        if (value.expiresAt <= now || tickets.size >= 1000) tickets.delete(key);
      }
      var token = crypto.randomUUID();
      tickets.set(token, {
        id: id, deadline: now + QUESTION_DURATION_MS, expiresAt: now + TICKET_LIFETIME_MS,
        options: JSON.parse(question.options_json), result: null
      });
      return { token: token, issuedAt: now, durationMs: QUESTION_DURATION_MS };
    },
    answerQuestion: function answerQuestion(token, selected) {
      var ticket = tickets.get(token);
      var now = Date.now();
      if (!ticket || ticket.expiresAt <= now) return { status: 404, body: { error: "Question expired" } };
      if (ticket.result) return { status: 200, body: ticket.result };
      if (selected === null && now < ticket.deadline) {
        return { status: 409, body: { error: "The timer is still running", remainingMs: ticket.deadline - now } };
      }
      if (selected !== null && !ticket.options.includes(selected)) {
        return { status: 400, body: { error: "Select one of the four choices" } };
      }
      var answer = getAnswer.get(ticket.id);
      if (!answer) return { status: 404, body: { error: "Answer missing" } };
      var timedOut = selected === null || now >= ticket.deadline;
      ticket.result = {
        answer: answer.correct_answer, explanation: answer.explanation,
        timedOut: timedOut, isCorrect: !timedOut && selected === answer.correct_answer,
        secondsLeft: Math.max(0, Math.ceil((ticket.deadline - now) / 1000))
      };
      return { status: 200, body: ticket.result };
    },
    close: function close() { db.close(); }
  };
}

module.exports = { openBank: openBank, getQuestionWording: getQuestionWording };
