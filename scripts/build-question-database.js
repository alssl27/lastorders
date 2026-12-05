"use strict";

var fs = require("fs");
var path = require("path");
var sqlite = require("node:sqlite");
var utils = require("./question-bank-utils.js");
var exportOfflineBank = require("./export-offline-bank.js");
var getQuestionWording = require("../question-bank-adapter.js").getQuestionWording;

var root = path.resolve(__dirname, "..");
var stagingDirectory = path.join(root, "staging");
var dataDirectory = path.join(root, "data");
var databasePath = path.join(dataDirectory, "music-quiz.sqlite");
var sourcePattern = /^source-(1960s-1970s|1980s-1990s|2000s-modern)(-batch-\d+)?\.json$/;
var sourceValidation = { requireFinalTotals: false, allowHeldSource: true };
var SOURCE_TOTAL = 800;

function readJson(filePath) {
  var records = JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
  if (!Array.isArray(records)) throw new Error(path.basename(filePath) + " must contain a JSON array");
  return records;
}

function loadSourceRecords() {
  var supplied = fs.readdirSync(stagingDirectory).filter(function sourceFile(name) {
    return sourcePattern.test(name);
  }).flatMap(function readSource(name) {
    return readJson(path.join(stagingDirectory, name));
  }).sort(function bySourceNumber(first, second) { return first.number - second.number; });
  if (!supplied.length || supplied.length % 200 !== 0) {
    throw new Error("Supplied questions must form complete numbered batches of 200");
  }
  var seenFacts = new Map();
  var seenQuestions = new Map();
  return supplied.map(function mapSource(record, index) {
    var indexInBatch = index % 200;
    var era = indexInBatch < 34 ? "1960s" : indexInBatch < 68 ? "1970s" :
      utils.ERAS[2 + Math.floor((indexInBatch - 68) / 33)];
    if (record.number !== index + 1 || record.era !== era) {
      throw new Error("Unexpected number or source round at question " + (index + 1));
    }
    var id = "existing-" + String(record.number).padStart(3, "0");
    var key = utils.normaliseText(record.factKey);
    var wording = utils.normaliseText(record.question);
    var duplicateOf = seenFacts.get(key) || seenQuestions.get(wording) || null;
    var reviewNote = record.reviewNote || null;
    if (!duplicateOf && !reviewNote) {
      seenFacts.set(key, id);
      seenQuestions.set(wording, id);
    }
    return {
      id: id, question: record.question, era: record.era, difficulty: record.difficulty,
      category: record.category, factKey: record.factKey, referenceYear: record.referenceYear || null,
      options: [record.answer].concat(record.distractors || []), answer: record.answer,
      explanation: record.explanation || null, sourceStatus: "existing",
      source: "The Ultimate Music Pub Quiz, question bank " + (Math.floor(index / 200) + 1),
      sourceNumber: record.number, sourceNote: record.sourceNote || null,
      reviewNote: reviewNote, reviewSource: record.reviewSource || null, duplicateOf: duplicateOf,
      playableText: record.playableText || null, wordingSource: record.wordingSource || null,
      verificationStatus: reviewNote ? "manual-review" : "verified"
    };
  });
}

function stableJson(value) {
  return JSON.stringify(value);
}

function databaseRecordMatches(existing, record) {
  return existing.question_text === record.question &&
    existing.era === record.era &&
    existing.difficulty === record.difficulty &&
    existing.category === record.category &&
    existing.options_json === stableJson(record.options) &&
    existing.fact_key === record.factKey &&
    existing.reference_year === (record.referenceYear ?? null) &&
    existing.source_status === record.sourceStatus &&
    existing.source_label === record.source &&
    existing.source_number === (record.sourceNumber ?? null) &&
    existing.source_note === (record.sourceNote ?? null) &&
    existing.review_note === (record.reviewNote ?? null) &&
    existing.review_source === (record.reviewSource ?? null) &&
    existing.duplicate_of === (record.duplicateOf ?? null) &&
    existing.verification_status === record.verificationStatus;
}

function answerRecordMatches(existing, record) {
  return existing.correct_answer === record.answer && existing.explanation === (record.explanation ?? null);
}

function initialiseDatabase(database) {
  database.exec("PRAGMA foreign_keys = ON");
  database.exec([
    "CREATE TABLE IF NOT EXISTS questions (",
    "  id TEXT PRIMARY KEY,",
    "  question_text TEXT NOT NULL,",
    "  normalised_text TEXT NOT NULL,",
    "  era TEXT NOT NULL CHECK (era IN ('1960s','1970s','1980s','1990s','2000s','2010s-2020s')),",
    "  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy','medium','hard')),",
    "  category TEXT NOT NULL,",
    "  options_json TEXT NOT NULL,",
    "  fact_key TEXT NOT NULL,",
    "  normalised_fact_key TEXT NOT NULL,",
    "  reference_year INTEGER,",
    "  source_status TEXT NOT NULL CHECK (source_status IN ('existing','newly-generated')),",
    "  source_label TEXT NOT NULL,",
    "  source_number INTEGER UNIQUE,",
    "  source_note TEXT,",
    "  review_note TEXT,",
    "  review_source TEXT,",
    "  duplicate_of TEXT REFERENCES questions(id) DEFERRABLE INITIALLY DEFERRED,",
    "  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified','manual-review'))",
    ");",
    "CREATE TABLE IF NOT EXISTS answers (",
    "  question_id TEXT PRIMARY KEY REFERENCES questions(id) ON DELETE RESTRICT,",
    "  correct_answer TEXT NOT NULL,",
    "  explanation TEXT",
    ");",
    "CREATE TABLE IF NOT EXISTS question_wording (",
    "  question_id TEXT PRIMARY KEY REFERENCES questions(id) ON DELETE RESTRICT,",
    "  playable_text TEXT NOT NULL,",
    "  evidence_url TEXT NOT NULL",
    ");",
    "CREATE INDEX IF NOT EXISTS questions_era_idx ON questions(era);",
    "CREATE UNIQUE INDEX IF NOT EXISTS playable_text ON questions(normalised_text)",
    "  WHERE review_note IS NULL AND duplicate_of IS NULL;",
    "CREATE UNIQUE INDEX IF NOT EXISTS playable_fact ON questions(normalised_fact_key)",
    "  WHERE review_note IS NULL AND duplicate_of IS NULL;"
  ].join("\n"));
}

function importRecords(database, records, validatePersisted) {
  var findQuestion = database.prepare("SELECT * FROM questions WHERE id = ?");
  var findAnswer = database.prepare("SELECT * FROM answers WHERE question_id = ?");
  var insertQuestion = database.prepare([
    "INSERT INTO questions (",
    " id, question_text, normalised_text, era, difficulty, category, options_json,",
    " fact_key, normalised_fact_key, reference_year, source_status, source_label,",
    " verification_status, source_number, source_note, review_note, review_source, duplicate_of",
    ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ].join(" "));
  var insertAnswer = database.prepare(
    "INSERT INTO answers (question_id, correct_answer, explanation) VALUES (?, ?, ?)"
  );
  var saveWording = database.prepare("INSERT INTO question_wording (question_id, playable_text, evidence_url) VALUES (?, ?, ?) " +
    "ON CONFLICT(question_id) DO UPDATE SET playable_text = excluded.playable_text, evidence_url = excluded.evidence_url");
  var clearWording = database.prepare("DELETE FROM question_wording WHERE question_id = ?");
  var existingWording = getQuestionWording(database);

  database.exec("BEGIN IMMEDIATE");
  try {
    records.forEach(function insert(record) {
      var existingQuestion = findQuestion.get(record.id);
      var existingAnswer = findAnswer.get(record.id);
      if (existingQuestion || existingAnswer) {
        if (!existingQuestion || !existingAnswer ||
            !databaseRecordMatches(existingQuestion, record) ||
            !answerRecordMatches(existingAnswer, record)) {
          throw new Error("Refusing to overwrite existing question " + record.id);
        }
        return;
      }
      insertQuestion.run(
        record.id, record.question, utils.normaliseText(record.question), record.era,
        record.difficulty, record.category, stableJson(record.options), record.factKey,
        utils.normaliseText(record.factKey), record.referenceYear ?? null, record.sourceStatus,
        record.source, record.verificationStatus, record.sourceNumber ?? null,
        record.sourceNote ?? null, record.reviewNote ?? null, record.reviewSource ?? null,
        record.duplicateOf ?? null
      );
      insertAnswer.run(record.id, record.answer, record.explanation ?? null);
    });
    records.forEach(function syncWording(record) {
      var existing = existingWording.get(record.id);
      if (record.playableText && (!existing || existing.playable_text !== record.playableText || existing.evidence_url !== record.wordingSource)) {
        saveWording.run(record.id, record.playableText, record.wordingSource);
      } else if (!record.playableText && existing) {
        clearWording.run(record.id);
      }
    });
    var report = validatePersisted();
    if (!report.valid) {
      console.error(JSON.stringify(report, null, 2));
      throw new Error("Persisted question bank failed validation");
    }
    database.exec("COMMIT");
    return report;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function readDatabaseRecords(database) {
  var wording = getQuestionWording(database);
  return database.prepare([
    "SELECT q.id, q.question_text AS question, q.era, q.difficulty, q.category,",
    " q.options_json, q.fact_key AS factKey, q.reference_year AS referenceYear,",
    " q.source_status AS sourceStatus, q.source_label AS source,",
    " q.source_number AS sourceNumber, q.source_note AS sourceNote,",
    " q.review_note AS reviewNote, q.review_source AS reviewSource, q.duplicate_of AS duplicateOf,",
    " q.verification_status AS verificationStatus,",
    " a.correct_answer AS answer, a.explanation",
    "FROM questions q LEFT JOIN answers a ON a.question_id = q.id",
    "ORDER BY CASE q.era",
    " WHEN '1960s' THEN 1 WHEN '1970s' THEN 2 WHEN '1980s' THEN 3",
    " WHEN '1990s' THEN 4 WHEN '2000s' THEN 5 ELSE 6 END, q.id"
  ].join(" ")).all().map(function hydrate(row) {
    var revision = wording.get(row.id);
    row.playableText = revision ? revision.playable_text : null;
    row.wordingSource = revision ? revision.evidence_url : null;
    row.options = JSON.parse(row.options_json);
    delete row.options_json;
    return row;
  });
}

function inspectDatabase(database, expectedRecords) {
  var records = readDatabaseRecords(database);
  var report = validateSources(records);
  report.sqliteIntegrity = database.prepare("PRAGMA integrity_check").get().integrity_check;
  report.foreignKeyProblems = database.prepare("PRAGMA foreign_key_check").all();
  report.answerCount = database.prepare("SELECT COUNT(*) AS count FROM answers").get().count;
  var heldIds = new Set(report.heldQuestions.map(function getId(question) { return question.id; }));
  report.playableByEra = Object.fromEntries(utils.ERAS.map(function start(era) { return [era, 0]; }));
  records.forEach(function countPlayable(record) {
    if (!heldIds.has(record.id)) report.playableByEra[record.era] += 1;
  });
  report.playableQuestions = records.length - heldIds.size;
  report.duplicatesHeld = records.filter(function hasOriginal(record) { return record.duplicateOf; }).length;
  report.wordingCorrections = records.filter(function revised(record) { return record.playableText; }).map(function describe(record) {
    return { number: record.sourceNumber, original: record.question, playable: record.playableText, evidence: record.wordingSource };
  });
  report.manualVerification = records.filter(function review(record) { return record.reviewNote; }).map(function explain(record) {
    return { number: record.sourceNumber, era: record.era, question: record.question,
      answer: record.answer, reason: record.reviewNote, evidence: record.reviewSource };
  }).sort(function bySourceNumber(first, second) { return first.number - second.number; });
  var expectedById = new Map(expectedRecords.map(function pair(record) { return [record.id, record]; }));
  report.sourceMismatches = records.filter(function compare(record) {
    var expected = expectedById.get(record.id);
    return !expected || record.question !== expected.question || record.answer !== expected.answer ||
      record.era !== expected.era || record.sourceNumber !== expected.sourceNumber ||
      record.sourceNote !== expected.sourceNote || record.playableText !== expected.playableText || record.wordingSource !== expected.wordingSource;
  }).map(function getId(record) { return record.id; });
  if (!records.length || report.answerCount !== records.length || report.sqliteIntegrity !== "ok" ||
      report.foreignKeyProblems.length || report.sourceMismatches.length ||
      expectedRecords.length !== records.length) report.valid = false;
  return report;
}

function validateSources(records) {
  var playable = records.map(function applyWording(record) {
    return record.playableText ? { ...record, question: record.playableText } : record;
  });
  var report = utils.validateQuestionBank(playable, sourceValidation);
  records.forEach(function validateWording(record) {
    if (record.playableText && (!record.playableText.trim() || !record.wordingSource || !record.wordingSource.startsWith("https://"))) {
      report.errors.push(record.id + ": revised playable wording requires a question and evidence URL");
    }
  });
  if (report.questionsBySourceStatus.existing !== SOURCE_TOTAL || records.length !== SOURCE_TOTAL) {
    report.errors.push("Expected exactly 800 supplied question records");
  }
  utils.ERAS.forEach(function checkEra(era) {
    var expected = 4 * utils.TARGET_EXISTING[era];
    if (report.questionsByEra[era] !== expected) report.errors.push(era + ": expected " + expected + " source questions");
  });
  report.valid = report.errors.length === 0;
  return report;
}

function main() {
  var records = loadSourceRecords();
  var stagingReport = validateSources(records);
  if (process.argv.includes("--check")) {
    console.log(JSON.stringify(stagingReport, null, 2));
    if (!stagingReport.valid) process.exitCode = 1;
    return;
  }
  if (!stagingReport.valid) {
    console.error(JSON.stringify(stagingReport, null, 2));
    throw new Error("Staging question bank failed validation");
  }
  fs.mkdirSync(dataDirectory, { recursive: true });
  var database = new sqlite.DatabaseSync(databasePath);
  var persistedReport;
  try {
    initialiseDatabase(database);
    persistedReport = importRecords(database, records, function validatePersisted() {
      return inspectDatabase(database, records);
    });
  } finally {
    database.close();
  }
  exportOfflineBank();
  persistedReport.database = path.relative(root, databasePath);
  console.log(JSON.stringify(persistedReport, null, 2));
}

if (require.main === module) main();

module.exports = {
  databasePath: databasePath,
  initialiseDatabase: initialiseDatabase,
  importRecords: importRecords,
  inspectDatabase: inspectDatabase,
  loadSourceRecords: loadSourceRecords
};
