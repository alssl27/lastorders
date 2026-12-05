"use strict";

var fs = require("node:fs");
var path = require("node:path");
var DatabaseSync = require("node:sqlite").DatabaseSync;
var openBank = require("../question-bank-adapter.js").openBank;

function exportOfflineBank() {
  var directory = path.join(__dirname, "..", "data");
  var bank = openBank();
  if (!bank) throw new Error("Build the question database before exporting its offline copy");
  var database = new DatabaseSync(path.join(directory, "music-quiz.sqlite"), { readOnly: true });
  try {
    var rounds = bank.getRounds(function sortChoices(options) { return options.sort(); });
    var getAnswer = database.prepare("SELECT correct_answer, explanation FROM answers WHERE question_id = ?");
    var answers = Object.create(null);
    rounds.forEach(function exportRound(round) {
      round.questions.forEach(function exportAnswer(question) {
        var row = getAnswer.get(question.id);
        if (!row || !question.options.includes(row.correct_answer)) {
          throw new Error("Missing or invalid answer for " + question.id);
        }
        answers[question.id] = { answer: row.correct_answer, explanation: row.explanation };
      });
    });

    fs.writeFileSync(path.join(directory, "offline-questions.js"),
      "window.LastOrdersOfflineRounds = " + JSON.stringify(rounds, null, 2) + ";\n", "utf8");
    fs.writeFileSync(path.join(directory, "offline-answers.js"),
      "window.LastOrdersOfflineAnswers = " + JSON.stringify(answers, null, 2) + ";\n", "utf8");
  } finally {
    database.close();
    bank.close();
  }
}

if (require.main === module) exportOfflineBank();
module.exports = exportOfflineBank;
