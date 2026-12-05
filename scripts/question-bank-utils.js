"use strict";

var ERAS = ["1960s", "1970s", "1980s", "1990s", "2000s", "2010s-2020s"];
var ERA_RANGES = {
  "1960s": [1960, 1969],
  "1970s": [1970, 1979],
  "1980s": [1980, 1989],
  "1990s": [1990, 1999],
  "2000s": [2000, 2009],
  "2010s-2020s": [2010, 2029]
};
var TARGET_TOTALS = {
  "1960s": 134,
  "1970s": 134,
  "1980s": 133,
  "1990s": 133,
  "2000s": 133,
  "2010s-2020s": 133
};
var TARGET_EXISTING = {
  "1960s": 34,
  "1970s": 34,
  "1980s": 33,
  "1990s": 33,
  "2000s": 33,
  "2010s-2020s": 33
};
var DIFFICULTIES = ["easy", "medium", "hard"];
var SOURCE_STATUSES = ["existing", "newly-generated"];
var VERIFICATION_STATUSES = ["verified", "manual-review"];
var CATEGORIES = [
  "artist", "band", "song", "album", "lyrics", "history", "chart",
  "eurovision", "british-music", "rock", "pop", "disco", "dance",
  "soul-rnb", "hip-hop", "collaboration", "award-record", "genre",
  "music-video", "member", "year", "debut", "general-music"
];

var STOP_WORDS = new Set([
  "a", "an", "and", "as", "at", "by", "did", "do", "does", "for", "from",
  "in", "is", "it", "name", "of", "on", "recorded", "released", "song",
  "the", "this", "to", "was", "what", "which", "who", "with", "whose"
]);

function cleanText(value) {
  return String(value == null ? "" : value).trim();
}

function normaliseText(value) {
  return cleanText(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function meaningTokens(value) {
  return normaliseText(value).split(" ").filter(function keep(token) {
    return token.length > 1 && !STOP_WORDS.has(token);
  });
}

function jaccard(first, second) {
  var left = new Set(first);
  var right = new Set(second);
  var union = new Set(first.concat(second));
  var intersection = Array.from(left).filter(function shared(token) {
    return right.has(token);
  });
  return union.size ? intersection.length / union.size : 1;
}

function duplicatePush(target, value) {
  if (target.indexOf(value) === -1) target.push(value);
}

function validateQuestionBank(records, options) {
  var settings = options || {};
  var requireFinalTotals = settings.requireFinalTotals !== false;
  var report = {
    valid: true,
    totalQuestions: Array.isArray(records) ? records.length : 0,
    questionsByEra: {},
    questionsByDifficulty: {},
    questionsByCategory: {},
    questionsBySourceStatus: {},
    generatedByEra: {},
    generatedDifficultyByEra: {},
    existingByEra: {},
    errors: [],
    duplicateIds: [],
    duplicateQuestionText: [],
    duplicateFactKeys: [],
    answerLeaks: [],
    potentialSemanticDuplicates: [],
    manualVerification: [],
    heldQuestions: []
  };
  var seenIds = new Map();
  var seenText = new Map();
  var seenFactKeys = new Map();
  var validRecords = Array.isArray(records) ? records : [];

  ERAS.forEach(function initialise(era) {
    report.questionsByEra[era] = 0;
    report.generatedByEra[era] = 0;
    report.generatedDifficultyByEra[era] = { easy: 0, medium: 0, hard: 0 };
    report.existingByEra[era] = 0;
  });

  validRecords.forEach(function inspect(record, index) {
    var location = "record " + (index + 1);
    var id = cleanText(record && record.id);
    var era = cleanText(record && record.era);
    var difficulty = cleanText(record && record.difficulty);
    var category = cleanText(record && record.category);
    var question = cleanText(record && record.question);
    var answer = cleanText(record && record.answer);
    var factKey = normaliseText(record && record.factKey);
    var sourceStatus = cleanText(record && record.sourceStatus);
    var source = cleanText(record && record.source);
    var verificationStatus = cleanText(record && record.verificationStatus);
    var optionsList = record && record.options;
    var referenceYear = record && record.referenceYear;
    var errorPrefix = id ? id : location;
    var held = record && sourceStatus === "existing" && Boolean(record.reviewNote || record.duplicateOf);

    if (!id) report.errors.push(location + ": id is required");
    if (!question) report.errors.push(errorPrefix + ": question is required");
    if (!answer) report.errors.push(errorPrefix + ": answer is required");
    if (record && record.explanation != null && typeof record.explanation !== "string") {
      report.errors.push(errorPrefix + ": explanation must be text");
    }
    if (!factKey) report.errors.push(errorPrefix + ": factKey is required");
    if (ERAS.indexOf(era) === -1) report.errors.push(errorPrefix + ": invalid era " + era);
    if (DIFFICULTIES.indexOf(difficulty) === -1) {
      report.errors.push(errorPrefix + ": invalid difficulty " + difficulty);
    }
    if (CATEGORIES.indexOf(category) === -1) {
      report.errors.push(errorPrefix + ": invalid category " + category);
    }
    if (SOURCE_STATUSES.indexOf(sourceStatus) === -1) {
      report.errors.push(errorPrefix + ": invalid sourceStatus " + sourceStatus);
    }
    if (!source) report.errors.push(errorPrefix + ": source is required");
    if (VERIFICATION_STATUSES.indexOf(verificationStatus) === -1) {
      report.errors.push(errorPrefix + ": invalid verificationStatus " + verificationStatus);
    }
    if (!Array.isArray(optionsList) || optionsList.length !== 4) {
      report.errors.push(errorPrefix + ": exactly four options are required");
    } else {
      var optionKeys = optionsList.map(normaliseText);
      if (optionsList.some(function invalid(option) { return typeof option !== "string" || !option.trim(); })) {
        report.errors.push(errorPrefix + ": options must be non-empty text");
      }
      if (new Set(optionKeys).size !== 4) {
        report.errors.push(errorPrefix + ": options must be unique");
      }
      if (!record || !optionsList.includes(record.answer)) {
        report.errors.push(errorPrefix + ": answer must exactly match an option");
      }
    }
    if ((referenceYear != null || sourceStatus === "newly-generated") &&
        (!Number.isInteger(referenceYear) || !ERA_RANGES[era] ||
        referenceYear < ERA_RANGES[era][0] || referenceYear > ERA_RANGES[era][1])) {
      report.errors.push(errorPrefix + ": referenceYear does not belong to " + era);
    }

    if (seenIds.has(id)) {
      duplicatePush(report.duplicateIds, seenIds.get(id) + " and " + errorPrefix);
    } else if (id) seenIds.set(id, errorPrefix);
    var questionKey = normaliseText(question);
    if (held) report.heldQuestions.push({ id: id, reason: record.reviewNote, duplicateOf: record.duplicateOf });
    if (!(settings.allowHeldSource && held)) {
      if (seenText.has(questionKey)) {
        duplicatePush(report.duplicateQuestionText, seenText.get(questionKey) + " and " + errorPrefix);
      } else if (questionKey) seenText.set(questionKey, errorPrefix);
      if (seenFactKeys.has(factKey)) {
        duplicatePush(report.duplicateFactKeys, seenFactKeys.get(factKey) + " and " + errorPrefix);
      } else if (factKey) seenFactKeys.set(factKey, errorPrefix);
      if (category !== "lyrics" && normaliseText(answer).length >= 4 &&
          (" " + questionKey + " ").includes(" " + normaliseText(answer) + " ")) {
        report.answerLeaks.push(errorPrefix);
      }
    }

    if (ERAS.indexOf(era) !== -1) report.questionsByEra[era] += 1;
    report.questionsByDifficulty[difficulty] = (report.questionsByDifficulty[difficulty] || 0) + 1;
    report.questionsByCategory[category] = (report.questionsByCategory[category] || 0) + 1;
    report.questionsBySourceStatus[sourceStatus] =
      (report.questionsBySourceStatus[sourceStatus] || 0) + 1;
    if (sourceStatus === "newly-generated" && report.generatedByEra[era] != null) {
      report.generatedByEra[era] += 1;
      if (report.generatedDifficultyByEra[era][difficulty] != null) {
        report.generatedDifficultyByEra[era][difficulty] += 1;
      }
    }
    if (sourceStatus === "existing" && report.existingByEra[era] != null) {
      report.existingByEra[era] += 1;
    }
    if (verificationStatus === "manual-review") report.manualVerification.push(id || location);
  });

  // A factKey is the primary semantic duplicate guard. This second pass catches
  // highly similar rewordings that accidentally received different fact keys.
  var comparisonRecords = settings.allowHeldSource ? validRecords.filter(function isPlayable(record) {
    return record && !record.reviewNote && !record.duplicateOf;
  }) : validRecords;
  for (var firstIndex = 0; firstIndex < comparisonRecords.length; firstIndex += 1) {
    var first = comparisonRecords[firstIndex] || {};
    var firstAnswer = normaliseText(first.answer);
    var firstTokens = meaningTokens(first.question);
    if (!firstAnswer || firstTokens.length < 3) continue;
    for (var secondIndex = firstIndex + 1; secondIndex < comparisonRecords.length; secondIndex += 1) {
      var second = comparisonRecords[secondIndex] || {};
      if (firstAnswer !== normaliseText(second.answer)) continue;
      var secondTokens = meaningTokens(second.question);
      if (secondTokens.length < 3) continue;
      var similarity = jaccard(firstTokens, secondTokens);
      if (similarity >= 0.78) {
        report.potentialSemanticDuplicates.push({
          firstId: first.id,
          secondId: second.id,
          similarity: Number(similarity.toFixed(3))
        });
      }
    }
  }

  if (requireFinalTotals) {
    if (report.totalQuestions !== 800) report.errors.push("bank must contain exactly 800 questions");
    ERAS.forEach(function checkTargets(era) {
      if (report.questionsByEra[era] !== TARGET_TOTALS[era]) {
        report.errors.push(era + ": expected " + TARGET_TOTALS[era] + " questions, found " + report.questionsByEra[era]);
      }
      if (report.generatedByEra[era] !== 100) {
        report.errors.push(era + ": expected 100 newly generated questions, found " + report.generatedByEra[era]);
      }
      var generatedDifficulty = report.generatedDifficultyByEra[era];
      if (generatedDifficulty.easy !== 40 || generatedDifficulty.medium !== 40 ||
          generatedDifficulty.hard !== 20) {
        report.errors.push(era + ": generated questions must contain 40 easy, 40 medium and 20 hard items");
      }
      if (report.existingByEra[era] !== TARGET_EXISTING[era]) {
        report.errors.push(era + ": expected " + TARGET_EXISTING[era] + " existing questions, found " + report.existingByEra[era]);
      }
    });
    if ((report.questionsBySourceStatus.existing || 0) !== 200) {
      report.errors.push("bank must contain exactly 200 existing questions");
    }
    if ((report.questionsBySourceStatus["newly-generated"] || 0) !== 600) {
      report.errors.push("bank must contain exactly 600 newly generated questions");
    }
  }

  if (report.duplicateIds.length) report.errors.push("duplicate question IDs detected");
  if (report.duplicateQuestionText.length) report.errors.push("duplicate question text detected");
  if (report.duplicateFactKeys.length) report.errors.push("duplicate semantic fact keys detected");
  if (!settings.allowHeldSource && report.heldQuestions.length) {
    report.errors.push("source questions held for review require resolution");
  }
  if (report.answerLeaks.length) report.errors.push("answers appear directly in non-lyrics questions");
  if (report.potentialSemanticDuplicates.length) {
    report.errors.push("potential reworded semantic duplicates detected");
  }
  report.valid = report.errors.length === 0;
  return report;
}

module.exports = {
  CATEGORIES: CATEGORIES,
  DIFFICULTIES: DIFFICULTIES,
  ERAS: ERAS,
  ERA_RANGES: ERA_RANGES,
  SOURCE_STATUSES: SOURCE_STATUSES,
  TARGET_EXISTING: TARGET_EXISTING,
  TARGET_TOTALS: TARGET_TOTALS,
  VERIFICATION_STATUSES: VERIFICATION_STATUSES,
  cleanText: cleanText,
  meaningTokens: meaningTokens,
  normaliseText: normaliseText,
  validateQuestionBank: validateQuestionBank
};
