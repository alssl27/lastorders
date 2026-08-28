(function runQuizApp() {
  "use strict";

  var TIMER_SECONDS = 20;
  var QUESTIONS_PER_ROUND = 5;
  var MAX_TEAMS = 10;

  var app = document.getElementById("app");
  var homeButton = document.getElementById("home-button");
  var soundToggle = document.getElementById("sound-toggle");
  var soundLabel = document.getElementById("sound-label");
  var toast = document.getElementById("toast");

  var timerInterval = null;
  var toastTimer = null;
  var teamDraft = ["", ""];
  var state = createEmptyState();
  var muted = readMutedPreference();

  function createEmptyState() {
    return {
      screen: "welcome",
      teams: [],
      rounds: [],
      roundIndex: 0,
      questionIndex: 0,
      turnIndex: 0,
      timeLeft: TIMER_SECONDS,
      answerLocked: false,
      answerResult: null
    };
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function icon(name) {
    var icons = {
      arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
      trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V4h6v3m2 0-1 13H8L7 7m4 4v5m3-5v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v4c0 3-1.5 5-4 6-2.5-1-4-3-4-6V4Zm4 10v4m-4 2h8M8 6H4v2c0 2 1.3 3.4 3.4 3.8M16 6h4v2c0 2-1.3 3.4-3.4 3.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m13 2-8 12h6l-1 8 9-13h-6V2Z" fill="currentColor"/></svg>'
    };

    return icons[name] || "";
  }

  function setScreenMarkup(markup, screenName) {
    clearTimer();
    state.screen = screenName;
    app.classList.remove("screen-enter");
    app.innerHTML = markup;
    void app.offsetWidth;
    app.classList.add("screen-enter");
    app.focus({ preventScroll: true });
  }

  function renderWelcome() {
    setScreenMarkup(
      '<section class="welcome-screen page-width">' +
        '<div class="welcome-copy">' +
          '<p class="section-label">THE PUB IS OPEN. THE MIC IS HOT.</p>' +
          '<h1>Think you know your <span>music?</span></h1>' +
          '<p class="welcome-intro">Seven rounds. Thirty-five questions picked at random from a 300-question bank. One glorious team leaves with bragging rights.</p>' +
          '<button class="primary-button hero-button" id="setup-button" type="button">SET UP YOUR TEAMS ' + icon("arrow") + '</button>' +
          '<p class="adult-note"><span>18+</span> Contains gloriously rude voice reactions.</p>' +
        '</div>' +
        '<div class="welcome-art" aria-hidden="true">' +
          '<div class="vinyl-record"><div class="vinyl-label"><span>7</span><small>ROUNDS</small></div></div>' +
          '<div class="poster-card poster-one"><strong>35</strong><span>QUESTIONS</span></div>' +
          '<div class="poster-card poster-two"><strong>20</strong><span>SECONDS</span></div>' +
          '<div class="sound-wave">' + Array(13).fill("<i></i>").join("") + '</div>' +
        '</div>' +
        '<div class="round-tape" aria-label="Quiz rounds">' +
          window.QUESTION_ROUNDS.map(function roundName(round) { return '<span>' + escapeHtml(round.name) + '</span>'; }).join('') +
        '</div>' +
      '</section>',
      "welcome"
    );

    document.getElementById("setup-button").addEventListener("click", renderSetup);
  }

  function renderSetup(focusLastInput) {
    var teamRows = teamDraft.map(function teamRow(name, index) {
      return (
        '<div class="team-entry">' +
          '<span class="team-number">' + String(index + 1).padStart(2, "0") + '</span>' +
          '<label class="sr-only" for="team-' + index + '">Team ' + (index + 1) + ' name</label>' +
          '<input id="team-' + index + '" class="team-input" type="text" maxlength="30" autocomplete="off" placeholder="TEAM ' + (index + 1) + ' NAME" value="' + escapeHtml(name) + '" />' +
          '<button class="remove-team" type="button" data-remove-team="' + index + '" aria-label="Remove team ' + (index + 1) + '">' + icon("trash") + '</button>' +
        '</div>'
      );
    }).join("");

    setScreenMarkup(
      '<section class="setup-screen narrow-page">' +
        '<div class="screen-heading">' +
          '<p class="section-label">PICK YOUR PLAYERS</p>' +
          '<h1>Name the teams</h1>' +
          '<p>Add between 2 and ' + MAX_TEAMS + ' teams. They’ll take turns answering through all seven rounds.</p>' +
        '</div>' +
        '<div class="team-form" id="team-form">' +
          '<div class="form-head"><span>LINE-UP</span><span id="team-count">' + teamDraft.length + ' / ' + MAX_TEAMS + '</span></div>' +
          '<div class="team-entries">' + teamRows + '</div>' +
          '<p class="form-error" id="form-error" role="alert"></p>' +
          '<div class="setup-actions">' +
            '<button class="secondary-button" id="add-team" type="button"' + (teamDraft.length >= MAX_TEAMS ? ' disabled' : '') + '>' + icon("plus") + ' ADD TEAM</button>' +
            '<button class="primary-button" id="start-quiz" type="button">START THE QUIZ ' + icon("arrow") + '</button>' +
          '</div>' +
        '</div>' +
        '<button class="text-button" id="back-welcome" type="button">← Back to the bar</button>' +
      '</section>',
      "setup"
    );

    bindSetupEvents();

    if (focusLastInput) {
      var inputs = app.querySelectorAll(".team-input");
      if (inputs.length) inputs[inputs.length - 1].focus();
    }
  }

  function collectTeamDraft() {
    teamDraft = Array.prototype.map.call(app.querySelectorAll(".team-input"), function getName(input) {
      return input.value;
    });
  }

  function bindSetupEvents() {
    var form = document.getElementById("team-form");

    form.addEventListener("click", function handleFormClick(event) {
      var removeButton = event.target.closest("[data-remove-team]");
      if (!removeButton) return;

      collectTeamDraft();
      var removeIndex = Number(removeButton.getAttribute("data-remove-team"));
      if (teamDraft.length > 1) {
        teamDraft.splice(removeIndex, 1);
        renderSetup(false);
      } else {
        showFormError("You need at least one team row.");
      }
    });

    document.getElementById("add-team").addEventListener("click", function addTeam() {
      collectTeamDraft();
      if (teamDraft.length >= MAX_TEAMS) return;
      teamDraft.push("");
      renderSetup(true);
    });

    document.getElementById("start-quiz").addEventListener("click", startQuiz);
    document.getElementById("back-welcome").addEventListener("click", renderWelcome);

    form.addEventListener("keydown", function startOnEnter(event) {
      if (event.key === "Enter" && event.target.matches(".team-input")) {
        event.preventDefault();
        startQuiz();
      }
    });
  }

  function showFormError(message) {
    var error = document.getElementById("form-error");
    if (error) error.textContent = message;
  }

  function startQuiz() {
    collectTeamDraft();
    var validation = window.QuizCore.validateTeamNames(teamDraft);

    if (!validation.valid) {
      showFormError(validation.message);
      var firstEmpty = Array.prototype.find.call(app.querySelectorAll(".team-input"), function isEmpty(input) {
        return !input.value.trim();
      });
      if (firstEmpty) firstEmpty.focus();
      return;
    }

    state = createEmptyState();
    state.teams = validation.names.map(function makeTeam(name, index) {
      return { id: "team-" + index + "-" + Date.now(), name: name, score: 0, correct: 0, attempts: 0 };
    });
    state.rounds = window.QuizCore.buildQuizRounds(window.QUESTION_ROUNDS, QUESTIONS_PER_ROUND);
    renderGame();
  }

  function getCurrentRound() {
    return state.rounds[state.roundIndex];
  }

  function getCurrentQuestion() {
    return getCurrentRound().questions[state.questionIndex];
  }

  function getActiveTeam() {
    return state.teams[state.turnIndex % state.teams.length];
  }

  function renderGame() {
    var round = getCurrentRound();
    var question = getCurrentQuestion();
    var activeTeam = getActiveTeam();
    var totalRoundQuestions = round.questions.length;
    var optionLetters = ["A", "B", "C", "D"];

    var answers = question.options.map(function answerButton(option, index) {
      var classes = ["answer-button"];
      var isSelected = state.answerResult && state.answerResult.selected === option;
      var isCorrectAnswer = state.answerLocked && option === question.answer;

      if (state.answerLocked) classes.push("is-locked");
      if (isSelected) classes.push("is-selected");
      if (isCorrectAnswer) classes.push("is-correct");
      if (isSelected && !state.answerResult.isCorrect) classes.push("is-incorrect");

      return (
        '<button class="' + classes.join(" ") + '" type="button" data-answer-index="' + index + '"' + (state.answerLocked ? ' disabled' : '') + '>' +
          '<span class="answer-letter">' + optionLetters[index] + '</span>' +
          '<span class="answer-copy">' + escapeHtml(option) + '</span>' +
          '<span class="answer-state" aria-hidden="true"></span>' +
        '</button>'
      );
    }).join("");

    var progress = round.questions.map(function questionDot(_, index) {
      var dotClass = index < state.questionIndex ? "is-done" : (index === state.questionIndex ? "is-current" : "");
      return '<span class="' + dotClass + '"></span>';
    }).join("");

    var feedbackMarkup = state.answerLocked ? buildFeedbackMarkup(question) : "";

    document.documentElement.style.setProperty("--round-accent", round.accent || "#c8ff19");
    setScreenMarkup(
      '<section class="game-screen page-width">' +
        '<div class="game-status">' +
          '<div class="round-status"><span>ROUND ' + (state.roundIndex + 1) + ' / ' + state.rounds.length + '</span><strong>' + escapeHtml(round.name) + '</strong></div>' +
          '<div class="question-progress" aria-label="Question ' + (state.questionIndex + 1) + ' of ' + totalRoundQuestions + '"><span>Q' + (state.questionIndex + 1) + ' / ' + totalRoundQuestions + '</span><div>' + progress + '</div></div>' +
          '<div class="active-team"><span>TEAM TURN</span><strong>' + escapeHtml(activeTeam.name) + '</strong><b>' + activeTeam.score.toLocaleString() + ' PTS</b></div>' +
        '</div>' +

        '<div class="game-stage">' +
          '<aside class="timer-panel">' +
            '<span class="timer-label">TIME LEFT</span>' +
            '<div class="timer-ring" id="timer-ring" style="--timer-progress: 1">' +
              '<div class="timer-value" id="timer-value">' + state.timeLeft + '</div>' +
              '<span>SECONDS</span>' +
            '</div>' +
            '<div class="timer-tip">' + icon("bolt") + '<span>FASTER ANSWERS<br />SCORE MORE</span></div>' +
          '</aside>' +

          '<div class="question-panel">' +
            '<p class="question-category">' + escapeHtml(round.name.toUpperCase()) + ' · QUESTION ' + (state.questionIndex + 1) + '</p>' +
            '<h1>' + escapeHtml(question.question) + '</h1>' +
            '<div class="answers-grid">' + answers + '</div>' +
            feedbackMarkup +
          '</div>' +

          '<aside class="scoreboard-panel">' +
            '<div class="scoreboard-heading"><span>LIVE TABLE</span><small>' + state.teams.length + ' TEAMS</small></div>' +
            '<ol class="mini-leaderboard">' + buildMiniLeaderboard(activeTeam.id) + '</ol>' +
          '</aside>' +
        '</div>' +
      '</section>',
      "game"
    );

    app.querySelectorAll("[data-answer-index]").forEach(function bindAnswer(button) {
      button.addEventListener("click", submitAnswer);
    });

    var nextButton = document.getElementById("next-question");
    if (nextButton) {
      nextButton.addEventListener("click", advanceQuestion);
      window.setTimeout(function focusNext() { nextButton.focus(); }, 50);
    } else {
      startTimer();
    }
  }

  function buildMiniLeaderboard(activeTeamId) {
    return window.QuizCore.rankTeams(state.teams).map(function leaderboardRow(team, index) {
      return (
        '<li class="' + (team.id === activeTeamId ? 'is-active' : '') + '">' +
          '<span class="rank">' + String(index + 1).padStart(2, "0") + '</span>' +
          '<span class="team-name">' + escapeHtml(team.name) + '</span>' +
          '<strong>' + team.score.toLocaleString() + '</strong>' +
        '</li>'
      );
    }).join("");
  }

  function buildFeedbackMarkup(question) {
    var result = state.answerResult;
    var heading;
    var detail;
    var className;

    if (result.timedOut) {
      heading = "TIME’S UP";
      detail = "The answer was " + question.answer + ".";
      className = "is-timeout";
    } else if (result.isCorrect) {
      heading = "CORRECT! +" + result.points + " PTS";
      detail = question.fact;
      className = "is-correct";
    } else {
      heading = "NOT THIS TIME";
      detail = "The answer was " + question.answer + ". " + question.fact;
      className = "is-wrong";
    }

    return (
      '<div class="answer-feedback ' + className + '" role="status" aria-live="polite">' +
        '<div><strong>' + escapeHtml(heading) + '</strong><p>' + escapeHtml(detail) + '</p></div>' +
        '<button class="primary-button next-button" id="next-question" type="button">' + getNextButtonLabel() + ' ' + icon("arrow") + '</button>' +
      '</div>'
    );
  }

  function getNextButtonLabel() {
    var isLastQuestion = state.questionIndex === getCurrentRound().questions.length - 1;
    var isLastRound = state.roundIndex === state.rounds.length - 1;
    if (isLastQuestion && isLastRound) return "FINAL RESULTS";
    if (isLastQuestion) return "ROUND RESULTS";
    return "NEXT QUESTION";
  }

  function submitAnswer(event) {
    if (state.answerLocked) return;

    var question = getCurrentQuestion();
    var selectedIndex = Number(event.currentTarget.getAttribute("data-answer-index"));
    var selected = question.options[selectedIndex];
    var isCorrect = selected === question.answer;
    var activeTeam = getActiveTeam();
    var points = isCorrect ? window.QuizCore.calculateScore(state.timeLeft) : 0;

    clearTimer();
    state.answerLocked = true;
    state.answerResult = {
      selected: selected,
      isCorrect: isCorrect,
      timedOut: false,
      points: points
    };

    activeTeam.attempts += 1;
    if (isCorrect) {
      activeTeam.correct += 1;
      activeTeam.score += points;
    }

    renderGame();
    speakReaction(isCorrect);
  }

  function startTimer() {
    clearTimer();
    state.timeLeft = TIMER_SECONDS;
    updateTimerDisplay();
    var deadline = Date.now() + TIMER_SECONDS * 1000;

    timerInterval = window.setInterval(function tickTimer() {
      var secondsRemaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (secondsRemaining !== state.timeLeft) {
        state.timeLeft = secondsRemaining;
        updateTimerDisplay();
      }
      if (secondsRemaining <= 0) handleTimeout();
    }, 200);
  }

  function updateTimerDisplay() {
    var timerValue = document.getElementById("timer-value");
    var timerRing = document.getElementById("timer-ring");
    if (!timerValue || !timerRing) return;

    timerValue.textContent = state.timeLeft;
    timerRing.style.setProperty("--timer-progress", state.timeLeft / TIMER_SECONDS);
    timerRing.classList.toggle("is-urgent", state.timeLeft <= 5);
    timerRing.setAttribute("aria-label", state.timeLeft + " seconds remaining");
  }

  function handleTimeout() {
    if (state.answerLocked) return;
    clearTimer();
    state.answerLocked = true;
    state.answerResult = { selected: null, isCorrect: false, timedOut: true, points: 0 };
    getActiveTeam().attempts += 1;
    renderGame();
  }

  function clearTimer() {
    if (timerInterval) {
      window.clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function advanceQuestion() {
    if (!state.answerLocked) return;

    state.turnIndex += 1;
    var atRoundEnd = state.questionIndex >= getCurrentRound().questions.length - 1;
    var atQuizEnd = atRoundEnd && state.roundIndex >= state.rounds.length - 1;

    if (atQuizEnd) {
      renderFinalResults();
      return;
    }

    if (atRoundEnd) {
      renderRoundResults();
      return;
    }

    state.questionIndex += 1;
    resetQuestionState();
    renderGame();
  }

  function resetQuestionState() {
    state.timeLeft = TIMER_SECONDS;
    state.answerLocked = false;
    state.answerResult = null;
  }

  function buildLeaderboardRows(teams) {
    return window.QuizCore.rankTeams(teams).map(function resultRow(team, index) {
      var accuracy = team.attempts ? Math.round((team.correct / team.attempts) * 100) : 0;
      return (
        '<li class="leaderboard-row ' + (index === 0 ? 'is-leading' : '') + '">' +
          '<span class="result-rank">' + (index === 0 ? icon("trophy") : String(index + 1).padStart(2, "0")) + '</span>' +
          '<span class="result-name">' + escapeHtml(team.name) + '</span>' +
          '<span class="result-stat"><small>CORRECT</small>' + team.correct + ' / ' + team.attempts + '</span>' +
          '<span class="result-stat"><small>ACCURACY</small>' + accuracy + '%</span>' +
          '<strong class="result-score">' + team.score.toLocaleString() + '<small>PTS</small></strong>' +
        '</li>'
      );
    }).join("");
  }

  function renderRoundResults() {
    var round = getCurrentRound();
    var leader = window.QuizCore.rankTeams(state.teams)[0];

    setScreenMarkup(
      '<section class="results-screen narrow-page">' +
        '<div class="screen-heading results-heading">' +
          '<p class="section-label">ROUND ' + (state.roundIndex + 1) + ' COMPLETE</p>' +
          '<h1>' + escapeHtml(round.name) + ' is in the bag.</h1>' +
          '<p><strong>' + escapeHtml(leader.name) + '</strong> currently leads on ' + leader.score.toLocaleString() + ' points.</p>' +
        '</div>' +
        '<ol class="results-leaderboard">' + buildLeaderboardRows(state.teams) + '</ol>' +
        '<div class="results-actions">' +
          '<span>NEXT UP <strong>' + escapeHtml(state.rounds[state.roundIndex + 1].name.toUpperCase()) + '</strong></span>' +
          '<button class="primary-button" id="continue-round" type="button">START ROUND ' + (state.roundIndex + 2) + ' ' + icon("arrow") + '</button>' +
        '</div>' +
      '</section>',
      "round-results"
    );

    document.getElementById("continue-round").addEventListener("click", function continueRound() {
      state.roundIndex += 1;
      state.questionIndex = 0;
      resetQuestionState();
      renderGame();
    });
  }

  function renderFinalResults() {
    var winners = window.QuizCore.getWinners(state.teams);
    var isTie = winners.length > 1;
    var winnerNames = winners.map(function getName(team) { return team.name; }).join(" & ");

    setScreenMarkup(
      '<section class="final-screen narrow-page">' +
        '<div class="confetti" aria-hidden="true">' + Array(28).fill(0).map(function confettiPiece(_, index) {
          var left = (index * 37) % 100;
          var delay = (index * -0.07).toFixed(2);
          return '<i style="--left:' + left + '%;--delay:' + delay + 's;--spin:' + (index * 23) + 'deg"></i>';
        }).join("") + '</div>' +
        '<div class="winner-crown" aria-hidden="true">' + icon("trophy") + '</div>' +
        '<p class="section-label">' + (isTie ? 'IT’S A DEAD HEAT' : 'THE PUB HAS SPOKEN') + '</p>' +
        '<h1>' + escapeHtml(winnerNames) + '</h1>' +
        '<p class="winner-line">' + (isTie ? 'share the crown with ' : 'win with ') + '<strong>' + winners[0].score.toLocaleString() + ' points!</strong></p>' +
        '<ol class="results-leaderboard final-leaderboard">' + buildLeaderboardRows(state.teams) + '</ol>' +
        '<div class="final-actions">' +
          '<button class="primary-button" id="restart-quiz" type="button">RESTART QUIZ ' + icon("arrow") + '</button>' +
          '<button class="secondary-button" id="change-teams" type="button">CHANGE TEAMS</button>' +
        '</div>' +
      '</section>',
      "final-results"
    );

    document.getElementById("restart-quiz").addEventListener("click", restartSameTeams);
    document.getElementById("change-teams").addEventListener("click", function changeTeams() {
      teamDraft = state.teams.map(function getName(team) { return team.name; });
      renderSetup(false);
    });
  }

  function restartSameTeams() {
    state.teams = state.teams.map(function resetTeam(team) {
      return { id: team.id, name: team.name, score: 0, correct: 0, attempts: 0 };
    });
    state.rounds = window.QuizCore.buildQuizRounds(window.QUESTION_ROUNDS, QUESTIONS_PER_ROUND);
    state.roundIndex = 0;
    state.questionIndex = 0;
    state.turnIndex = 0;
    resetQuestionState();
    renderGame();
  }

  function readMutedPreference() {
    try {
      return window.localStorage.getItem("last-orders-muted") === "true";
    } catch (error) {
      return false;
    }
  }

  function saveMutedPreference() {
    try {
      window.localStorage.setItem("last-orders-muted", String(muted));
    } catch (error) {
      // The quiz still works when storage is unavailable.
    }
  }

  function updateSoundToggle() {
    soundToggle.classList.toggle("is-muted", muted);
    soundToggle.setAttribute("aria-pressed", String(muted));
    soundLabel.textContent = muted ? "REACTIONS MUTED" : "REACTIONS ON";
  }

  function speakReaction(isCorrect) {
    if (muted || !("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();
    var phrase = isCorrect ? "What a clever cunt!" : "You thick fuck!";
    var utterance = new SpeechSynthesisUtterance(phrase);
    var voices = window.speechSynthesis.getVoices();
    var preferredVoice = voices.find(function findBritishVoice(voice) {
      return /^en-GB/i.test(voice.lang);
    }) || voices.find(function findEnglishVoice(voice) {
      return /^en/i.test(voice.lang);
    });

    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.volume = 1;
    utterance.rate = isCorrect ? 1.08 : 0.95;
    utterance.pitch = isCorrect ? 1.28 : 0.78;
    window.speechSynthesis.speak(utterance);
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("is-visible");
    toastTimer = window.setTimeout(function hideToast() {
      toast.classList.remove("is-visible");
    }, 1800);
  }

  soundToggle.addEventListener("click", function toggleSound() {
    muted = !muted;
    if (muted && "speechSynthesis" in window) window.speechSynthesis.cancel();
    saveMutedPreference();
    updateSoundToggle();
    showToast(muted ? "Voice reactions muted" : "Voice reactions armed");
  });

  homeButton.addEventListener("click", function goHome() {
    if (state.screen === "welcome") return;
    var inProgress = ["game", "round-results"].indexOf(state.screen) !== -1;
    if (inProgress && !window.confirm("Leave this quiz and return to the start screen?")) return;
    clearTimer();
    state = createEmptyState();
    teamDraft = ["", ""];
    renderWelcome();
  });

  window.addEventListener("beforeunload", clearTimer);

  updateSoundToggle();
  renderWelcome();
})();
