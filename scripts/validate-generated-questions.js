"use strict";

var fs = require("fs");
var path = require("path");
var utils = require("./question-bank-utils.js");

var root = path.resolve(__dirname, "..");
var records = [];
var errors = [];

utils.ERAS.forEach(function readEra(era) {
  var filePath = path.join(root, "staging", "generated-" + era + ".json");
  if (!fs.existsSync(filePath)) {
    errors.push("Missing " + path.relative(root, filePath));
    return;
  }
  var eraRecords = JSON.parse(fs.readFileSync(filePath, "utf8")).map(function addSource(record) {
    return Object.assign({ source: "New question generated for Last Orders" }, record);
  });
  if (eraRecords.length !== 100) errors.push(era + " must contain exactly 100 generated questions");
  var difficulty = { easy: 0, medium: 0, hard: 0 };
  eraRecords.forEach(function count(record) {
    difficulty[record.difficulty] = (difficulty[record.difficulty] || 0) + 1;
  });
  if (difficulty.easy !== 40 || difficulty.medium !== 40 || difficulty.hard !== 20) {
    errors.push(era + " must use the 40 easy / 40 medium / 20 hard split");
  }
  records = records.concat(eraRecords);
});

var report = utils.validateQuestionBank(records, { requireFinalTotals: false });
if (records.length !== 600) errors.push("Generated bank must contain exactly 600 questions");
utils.ERAS.forEach(function confirmEra(era) {
  if (report.questionsByEra[era] !== 100) {
    errors.push(era + " generated count is " + report.questionsByEra[era] + ", expected 100");
  }
});
report.errors = report.errors.concat(errors);
report.valid = report.errors.length === 0;

console.log(JSON.stringify(report, null, 2));
if (!report.valid) process.exitCode = 1;
