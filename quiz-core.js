(function exposeQuizCore(globalScope) {
  "use strict";

  function shuffle(items, rng) {
    var random = rng || Math.random;
    var result = items.slice();

    for (var index = result.length - 1; index > 0; index -= 1) {
      var swapIndex = Math.floor(random() * (index + 1));
      var temporary = result[index];
      result[index] = result[swapIndex];
      result[swapIndex] = temporary;
    }

    return result;
  }

  function normaliseTeamName(name) {
    return String(name || "").trim().replace(/\s+/g, " ");
  }

  function validateTeamNames(names) {
    var cleaned = names.map(normaliseTeamName);
    var nonEmpty = cleaned.filter(Boolean);

    if (nonEmpty.length < 2) {
      return { valid: false, message: "Add at least two team names to start.", names: cleaned };
    }

    if (nonEmpty.length !== cleaned.length) {
      return { valid: false, message: "Every team needs a name.", names: cleaned };
    }

    var lowered = nonEmpty.map(function toLower(name) {
      return name.toLocaleLowerCase();
    });

    if (new Set(lowered).size !== lowered.length) {
      return { valid: false, message: "Team names must be different.", names: cleaned };
    }

    if (nonEmpty.some(function isTooLong(name) { return name.length > 30; })) {
      return { valid: false, message: "Keep team names to 30 characters or fewer.", names: cleaned };
    }

    return { valid: true, message: "", names: cleaned };
  }

  function calculateScore(timeLeft) {
    var safeTime = Math.max(0, Math.floor(Number(timeLeft) || 0));
    return 100 + safeTime * 5;
  }

  function buildQuizRounds(rounds, questionsPerRound, rng) {
    var random = rng || Math.random;

    return rounds.map(function prepareRound(round) {
      var selectedQuestions = shuffle(round.questions, random)
        .slice(0, questionsPerRound || round.questions.length)
        .map(function prepareQuestion(question) {
          return {
            id: question.id,
            question: question.question,
            answer: question.answer,
            fact: question.fact,
            options: shuffle(question.options, random)
          };
        });

      return {
        id: round.id,
        name: round.name,
        shortName: round.shortName || round.name,
        accent: round.accent,
        questions: selectedQuestions
      };
    });
  }

  function rankTeams(teams) {
    return teams.slice().sort(function byScoreThenAccuracyThenName(first, second) {
      if (second.score !== first.score) return second.score - first.score;
      if ((second.correct || 0) !== (first.correct || 0)) return (second.correct || 0) - (first.correct || 0);
      return first.name.localeCompare(second.name);
    });
  }

  function getWinners(teams) {
    var ranked = rankTeams(teams);
    if (!ranked.length) return [];
    var winningScore = ranked[0].score;
    return ranked.filter(function hasWinningScore(team) {
      return team.score === winningScore;
    });
  }

  var QuizCore = {
    shuffle: shuffle,
    normaliseTeamName: normaliseTeamName,
    validateTeamNames: validateTeamNames,
    calculateScore: calculateScore,
    buildQuizRounds: buildQuizRounds,
    rankTeams: rankTeams,
    getWinners: getWinners
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = QuizCore;
  }

  globalScope.QuizCore = QuizCore;
})(typeof window !== "undefined" ? window : globalThis);
