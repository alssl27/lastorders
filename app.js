(async function runQuizApp() {
  "use strict";


  // Keep analytics separate from quiz storage and never pass game state to Google.
  const measurement = 'G-ZLM0E1S8SM';
  const disableKey = 'ga-disable-' + measurement;
  const consentKey = 'last-orders:analytics-v1';
  let analyticsOn = false;
  let tagLoaded = false;
  let pageCounted = false;
  let measuredGame = false;
  const fromReel = new URLSearchParams(location.search).get('utm_source') === 'facebook';
  // Discard click IDs and arbitrary query parameters before the tag can read them.
  const cleanPath = location.pathname + (fromReel ?
    '?utm_source=facebook&utm_medium=social&utm_campaign=christmas' : '');
  if (location.pathname + location.search + location.hash !== cleanPath) {
    try { history.replaceState(history.state, '', cleanPath); } catch {}
  }
  function tag() { window.dataLayer.push(arguments); }
  function countQuizEvent(name) {
    if (!analyticsOn) return;
    tag('event', name, { send_to: measurement, quiz_source: fromReel ? 'facebook' : 'other' });
  }
  function changeAnalytics(enabled) {
    analyticsOn = enabled;
    window[disableKey] = !enabled;
    if (!enabled) {
      measuredGame = false;
      if (tagLoaded) tag('consent', 'update', {analytics_storage:'denied'});
      for (const key of ['_ga', '_ga_ZLM0E1S8SM']) {
        document.cookie = key + '=; Max-Age=0; Path=/; SameSite=Lax';
      }
      return;
    }
    if (location.pathname + location.search + location.hash !== cleanPath) return;
    if (!tagLoaded) {
      tagLoaded = true;
      window.dataLayer = window.dataLayer || [];
      tag('consent', 'default', {ad_storage:'denied', ad_personalization:'denied',
        ad_user_data:'denied', analytics_storage:'granted'});
      tag('js', new Date());
      const page = location.origin + cleanPath;
      tag('config', measurement, {
        page_location:page, page_referrer:'', send_page_view:false,
        allow_google_signals:false, allow_ad_personalization_signals:false,
        cookie_domain:'none', cookie_expires:2592000, cookie_update:false
      });
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurement;
      document.head.append(script);
    } else tag('consent', 'update', {analytics_storage:'granted'});
    if (!pageCounted) {
      countQuizEvent('page_view');
      if (fromReel) countQuizEvent('facebook_visit');
      pageCounted = true;
    }
  }
  function trackGameStart() {
    measuredGame = analyticsOn;
    countQuizEvent('game_start');
    if (fromReel) countQuizEvent('facebook_game_start');
  }
  function analyticsChoice() {
    try {
      const choice = JSON.parse(localStorage.getItem(consentKey));
      if (choice && choice.until > Date.now() && typeof choice.allow === 'boolean') return choice.allow;
    } catch {}
    return null;
  }
  function analyticsPrompt() {
    if (document.getElementById('quiz-consent')) return;
    const popup = document.createElement('dialog');
    popup.id = 'quiz-consent';
    popup.setAttribute('aria-labelledby','stats-title');
    popup.setAttribute('aria-describedby','stats-info');
    popup.style.cssText = 'position:fixed;inset:auto 0 12px;margin:0 auto;width:min(420px,94vw);max-height:90dvh;overflow:auto;border:1px solid #54eafb;background:#130c25;color:white;border-radius:18px;padding:18px;box-shadow:0 0 28px #080516;font:15px/1.4 system-ui;text-align:left';
    popup.innerHTML = '<strong id="stats-title" style="font-size:19px">Help improve Last Orders?</strong>' +
      '<p id="stats-info" style="margin:8px 0 14px">Allow Google Analytics cookies for 30 days to count visits, Facebook referrals and games started or finished? No player names, answers or scores. Play either way. Change your choice in Quiz Settings. <a style="color:#5ae9ff" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google privacy</a></p>' +
      '<div style="display:flex;gap:10px"><button type="button">No thanks</button><button type="button">Allow analytics</button></div>';
    function choose(allow) {
      try { localStorage.setItem(consentKey,JSON.stringify({allow,until:Date.now()+2592000000})); } catch {}
      popup.close();
      popup.remove();
      changeAnalytics(allow);
      const settings = document.getElementById('stats-settings');
      if (settings) settings.textContent = analyticsLabel();
    }
    popup.querySelectorAll('button').forEach((button,index)=>{
      button.style.cssText='flex:1;min-height:46px;border-radius:10px;background:#281843;color:white;border:1px solid #e99dff;cursor:pointer;font:bold 14px system-ui';
      button.onclick = () => choose(index===1);
    });
    popup.oncancel = e => { e.preventDefault(); choose(false); };
    document.body.append(popup);
    popup.showModal();
  }
  function analyticsLabel() { return 'Analytics cookies: ' + (analyticsOn ? 'on' : 'off') + ' · Change'; }

  var TIMER_SECONDS = 20;
  var QUESTIONS_PER_ROUND = 50;
  var roundLength = QUESTIONS_PER_ROUND;
  var QUESTION_HISTORY_KEY = "last-orders-used-question-ids";
  var EXHAUSTED_MESSAGE = "Choose another era or reset played questions in Quiz Settings.";
  var selectedMode = "random";
  var database = window.QuizDatabase;
  var localAnswers;
  var usedQuestionIds = new Set();
  var modeLabels = {
    "60s": "1960s",
    "70s": "1970s",
    "80s": "1980s",
    "90s": "1990s",
    "2000s": "2000s",
    now: "2010s–2020s",
    random: "All eras (random)"
  };
  var modeRoundIds = { "60s": "sixties", "70s": "seventies", "80s": "eighties", "90s": "nineties", "2000s": "noughties", now: "now" };
  var menuArtwork = "design/neon-pub-menu.webp";
  var MAX_TEAMS = 10;

  var app = document.getElementById("app");
  var homeButton = document.getElementById("home-button");
  var soundToggle = document.getElementById("sound-toggle");
  var soundLabel = document.getElementById("sound-label");
  var toast = document.getElementById("toast");

  var timerInterval = null;
  var timeoutReveal = null;
  var toastTimer = null;
  var audioContext = null;
  var wrongAnswerAudio = null;
  var wrongAnswerBuzzer = null;
  var wrongAnswerVoiceTimer = null;
  var teamDraft = ["", ""];
  var state = createEmptyState();
  // Play in memory by default, including when browser storage is blocked.
  const memory = new Map();
  const rememberKey = 'last-orders-remember';
  const savedKeys = [QUESTION_HISTORY_KEY, 'last-orders-muted', 'last-orders-show', 'last-orders-scores'];
  let remember = false;
  try { remember = localStorage.getItem(rememberKey) === 'yes'; } catch {}
  const store = {
    getItem(key) {
      if (remember) try { return localStorage.getItem(key); } catch {}
      return memory.get(key) || null;
    },
    setItem(key, value) {
      memory.set(key, value);
      if (remember) localStorage.setItem(key, value);
    },
    removeItem(key) {
      memory.delete(key);
      if (remember) localStorage.removeItem(key);
    }
  };
  var muted = readMutedPreference();
  const preferences = { volume: 75, reduce: false, voice: true, voicePreferenceSet: false };
  try {
    const saved = JSON.parse(store.getItem('last-orders-show') || '{}');
    if (Number.isInteger(saved.volume)) preferences.volume = Math.max(0, Math.min(100, saved.volume));
    preferences.reduce = saved.reduce === true;
    if (saved.voicePreferenceSet === true && typeof saved.voice === "boolean") {
      preferences.voice = saved.voice;
      preferences.voicePreferenceSet = true;
    }
  } catch { /* Private browsing can disable storage. */ }
  document.documentElement.classList.toggle('still', preferences.reduce);
  function quietMotion() {
    return preferences.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function level() { return preferences.volume / 100; }
  function configureShow(dialog) {
    const controls = document.createElement('div');
    controls.className = 'show-controls';
    controls.innerHTML = '<label>Volume <input type="range" min="0" max="100" id="volume"></label>' +
      '<label>Reduce motion <input type="checkbox" id="reduce"></label>' +
      '<label>Local adult voice (18+) <input type="checkbox" id="voice"></label>' +
      '<label>Save scores, history &amp; settings <input type="checkbox" id="remember"></label><details><summary>Privacy &amp; saved data</summary><p><strong>Last Orders · 15 December 2026</strong></p>' +
      '<p>Use nicknames, especially on a shared screen. Players can see the team names and scores. The public quiz calculates points and chooses questions in your browser. It does not send your answers, names or scores to a leaderboard server.</p>' +
      '<p><strong>Your choice</strong><br>By default, reloading ends the game and clears the current scores. If you enable Save scores, history &amp; settings, you consent to this browser keeping preferences, played question IDs and the latest scoreboard so you can come back to them. Unfinished games cannot be resumed.</p>' +
      '<p>Turn saving off to withdraw consent and delete saved items. Clear saved quiz data also removes older Last Orders data in this browser. You can still play without saving.</p>' +
      '<p><strong>Hosting and sound</strong><br>GitHub Pages serves the public site and logs visitor IP addresses for security. See the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">GitHub privacy statement</a> for its storage and transfer practices. Optional Google Analytics cookies measure visits, Facebook referrals and game starts and finishes for this site. Google receives technical information such as your browser and network address. No advertising features are enabled. Your choice and analytics cookies last up to 30 days. Withdraw in Quiz Settings to stop collection and clear those cookies. See <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google privacy</a>. Optional adult reactions use a local English voice where available.</p>' +
      '<p><strong>Your rights</strong><br>You can ask about access, correction, deletion, restriction, objection or portability where applicable. You can also <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noopener noreferrer">complain to the ICO</a>.</p><button type="button" class="secondary-button" id="forget">Clear saved quiz data</button></details>';
    dialog.querySelector('.neon-settings-actions').after(controls);
    controls.querySelectorAll('input').forEach(input => {
      if (input.id === 'remember') {
        input.checked = remember;
        input.onchange = () => {
          try {
            if (input.checked) {
              localStorage.setItem(rememberKey, 'yes');
              memory.forEach((value, key) => localStorage.setItem(key, value));
            } else {
              savedKeys.forEach(key => localStorage.removeItem(key));
              localStorage.removeItem(rememberKey);
            }
            remember = input.checked;
          } catch { input.checked = remember; showToast('Storage unavailable.'); }
        };
        return;
      }
      if (input.type === 'range') input.value = preferences.volume;
      else input.checked = preferences[input.id];
      input.oninput = () => {
        preferences[input.id] = input.type === 'range' ? input.valueAsNumber : input.checked;
        if (input.id === 'voice') preferences.voicePreferenceSet = true;
        document.documentElement.classList.toggle('still', preferences.reduce);
        if (wrongAnswerAudio) wrongAnswerAudio.volume = level();
        try { store.setItem('last-orders-show', JSON.stringify(preferences)); } catch {}
      };
    });
    const statsButton = document.createElement('button');
    statsButton.id = 'stats-settings';
    statsButton.type = 'button';
    statsButton.className = 'secondary-button';
    statsButton.textContent = analyticsLabel();
    statsButton.onclick = analyticsPrompt;
    controls.querySelector('details').before(statsButton);
    controls.querySelector('#forget').onclick = () => {
      if (!confirm('Clear settings, scores and question history on this device?')) return;
      try {
        changeAnalytics(false);
        localStorage.removeItem(consentKey);
        savedKeys.concat(rememberKey).forEach(k => localStorage.removeItem(k));
        location.reload();
      } catch { showToast('Browser storage is unavailable.'); }
    };
  }

  if (!database) {
    try {
      app.innerHTML = '<p class="show-loading" role="status">Opening the question bank…</p>';
      window.QUESTION_ROUNDS = await loadLocalBankData("offline-questions.js", "LastOrdersOfflineRounds");
      localAnswers = loadLocalBankData('offline-answers.js', 'LastOrdersOfflineAnswers');
      localAnswers.catch(() => { localAnswers = null; });
    } catch (error) {
      window.QUESTION_ROUNDS = [];
      app.innerHTML = '<section class="show-loading" role="alert"><h1>Questions unavailable</h1><p>Check your connection and try again.</p><button class="primary-button">Retry</button></section>';
      app.querySelector('button').onclick = () => location.reload();
      return;
    }
  }

  function loadLocalBankData(file, exportName) {
    return new Promise(function load(resolve, reject) {
      var script = document.createElement("script");
      script.src = "data/" + file;
      script.onload = function read() {
        var data = window[exportName];
        delete window[exportName];
        script.remove();
        if (data) resolve(data);
        else reject(new Error("Missing data in " + file));
      };
      script.onerror = function unableToLoad() {
        script.remove();
        reject(new Error("Could not load " + file));
      };
      document.head.appendChild(script);
    });
  }

  function createEmptyState() {
    return {
      screen: "welcome",
      teams: [],
      rounds: [],
      roundIndex: 0,
      questionIndex: 0,
      turnIndex: 0,
      timeLeft: TIMER_SECONDS,
      questionDeadline: 0,
      answerLocked: false,
      answerResult: null,
      answerPending: false,
      questionTicket: null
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
      play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5a1 1 0 0 1 1.5-.9l14 7.5a1 1 0 0 1 0 1.8l-14 7.5A1 1 0 0 1 5 19.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
      list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
      settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3.2 10 1.8h4l.5 1.4 1 2 2.2.8 2.4-.2 2 3.5-1.6 1.7v2l1.6 1.7-2 3.5-2.4-.2-2.2.9-1 1.9-.5 1.4h-4l-.5-1.4-1-1.9-2.2-.9-2.4.2-2-3.5L3.5 13v-2L2 9.3l2-3.5 2.4.2 2.2-.8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
      info: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 9h3v11m-4 0h8" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="4" r="1.5" fill="currentColor"/></svg>',
      sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3Z" fill="currentColor"/><path d="M15 8.5a5 5 0 0 1 0 7M18.5 6a8.4 8.4 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
      close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
      plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
      trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V4h6v3m2 0-1 13H8L7 7m4 4v5m3-5v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v4c0 3-1.5 5-4 6-2.5-1-4-3-4-6V4Zm4 10v4m-4 2h8M8 6H4v2c0 2 1.3 3.4 3.4 3.8M16 6h4v2c0 2-1.3 3.4-3.4 3.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m13 2-8 12h6l-1 8 9-13h-6V2Z" fill="currentColor"/></svg>'
    };

    return icons[name] || "";
  }

  function setScreenMarkup(markup, screenName) {
    var screenChanged = document.body.dataset.quizScreen !== screenName;
    clearTimer();
    state.screen = screenName;
    document.body.dataset.quizScreen = screenName;
    app.classList.remove("screen-enter");
    app.innerHTML = markup;
    const heading = app.querySelector('h1');
    if (screenChanged && heading && screenName !== 'game') {
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
    void app.offsetWidth;
    app.classList.add("screen-enter");
    if (screenChanged) window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  function renderWelcome() {
    var eras = Object.keys(modeRoundIds).map(function eraButton(mode) {
      var available = hasMode(mode);
      return '<button class="neon-hit neon-era" type="button" data-mode="' + mode +
        '" aria-label="' + escapeHtml(modeLabels[mode]) + '"' + (available ? '' : ' disabled') + '>' +
        '<span class="neon-era-disc" aria-hidden="true"></span>' +
        '<span class="neon-era-label">' + (mode === "now" ? "2010s+" : modeLabels[mode]) + '</span>' +
      '</button>';
    }).join("");
    setScreenMarkup(
      '<section class="neon-menu" aria-labelledby="menu-title">' +
        '<div class="neon-menu-stage">' +
          '<div class="neon-menu-picture" aria-hidden="true">' +
            '<img class="neon-menu-art" src="' + menuArtwork + '" width="1672" height="941" alt="" draggable="false">' +
          '</div>' +
          '<h1 class="sr-only" id="menu-title">Pub Music Quiz</h1>' +
          '<div class="neon-tools" role="group" aria-label="Quiz controls">' +
            '<button class="neon-hit neon-tool" id="menu-sound" type="button" aria-label="Mute sound" aria-pressed="false">' + icon("sound") + '</button>' +
            '<button class="neon-hit neon-tool" id="menu-info" type="button" aria-label="How to play" aria-haspopup="dialog">' + icon("info") + '</button>' +
            '<button class="neon-hit neon-tool" id="menu-gear" type="button" aria-label="Settings" aria-haspopup="dialog">' + icon("settings") + '</button>' +
          '</div>' +
          '<nav class="neon-actions" aria-label="Main menu">' +
            menuButton("setup-button", "play", "Play Quiz") +
            menuButton("choose-round", "list", "Choose Round") +
            menuButton("menu-scoreboard", "trophy", "Scoreboard") +
            menuButton("menu-settings", "settings", "Quiz Settings") +
          '</nav>' +
          '<div class="neon-eras" role="group" aria-label="Play an era">' + eras + '</div>' +
        '</div>' +
      '</section>' +
      '<dialog class="neon-dialog" id="menu-dialog" aria-labelledby="menu-dialog-title"></dialog>',
      "welcome"
    );

    const intro = document.createElement('div');
    intro.className = 'show-intro';
    intro.textContent = '2–10 teams   •   20 seconds per question   •   18+';
    document.getElementById('setup-button').before(intro);
    document.getElementById("setup-button").addEventListener("click", function startSetup() { renderSetup(false); });
    document.getElementById("choose-round").addEventListener("click", function chooseRound() { showMenuDialog("rounds"); });
    document.getElementById("menu-scoreboard").addEventListener("click", function scoreboard() { showMenuDialog("scoreboard"); });
    document.getElementById("menu-settings").addEventListener("click", function settings() { showMenuDialog("settings"); });
    document.getElementById("menu-gear").addEventListener("click", function settings() { showMenuDialog("settings"); });
    document.getElementById("menu-info").addEventListener("click", function info() { showMenuDialog("info"); });
    document.getElementById("menu-sound").addEventListener("click", toggleSound);
    updateSoundToggle();
    app.querySelectorAll("[data-mode]").forEach(function bindMode(button) {
      button.addEventListener("click", function playEra() { openTeamSetup(button.dataset.mode); });
    });
  }

  function menuButton(id, iconName, title) {
    return '<button class="neon-hit neon-action" id="' + id + '" type="button" aria-label="' + title + '"' +
      (id === "setup-button" ? '' : ' aria-haspopup="dialog"') + '>' +
      icon(iconName) + '<span>' + title + '</span></button>';
  }

  function hasMode(mode) {
    return mode === "random" || window.QUESTION_ROUNDS.some(function availableRound(round) {
      return round.id === modeRoundIds[mode] && round.questions.length > 0;
    });
  }

  function openTeamSetup(mode) {
    if (!hasMode(mode)) return;
    selectedMode = mode;
    renderSetup(false);
  }

  function showMenuDialog(panel) {
    var dialog = document.getElementById("menu-dialog");
    var titles = { rounds: "Choose Round", scoreboard: "Scoreboard", settings: "Quiz Settings", info: "How to play" };
    var body;
    if (panel === "rounds") {
      body = '<div class="neon-round-choices">' +
        Object.keys(modeLabels).filter(hasMode).map(function roundButton(mode) {
          return '<button class="secondary-button" type="button" data-round-choice="' + mode + '">' +
            escapeHtml(modeLabels[mode]) + '</button>';
        }).join('') + '</div>';
    } else if (panel === "scoreboard") {
      var scores = readLastScoreboard();
      body = scores ? '<p>Latest completed quiz · ' + escapeHtml(scores.mode) + '</p>' +
        '<ol class="results-leaderboard menu-leaderboard">' + buildLeaderboardRows(scores.teams) + '</ol>' :
        '<p>Finish a quiz to see your team scores here.</p>';
    } else if (panel === "settings") {
      body = '<div class="neon-settings-actions">' +
        '<button class="secondary-button" id="settings-sound" type="button">' + icon("sound") + '<span></span></button>' +
        '</div><p>Questions are shuffled. Reset to play previously used questions again.</p><button type="button" class="secondary-button" id="reset-played">Reset played questions</button>';
    } else {
      body = '<p>Choose an era or play all eras together. Enter the names of at least two players or teams. Pick 5, 10, 25 or 50 questions per era.</p>' +
        '<p>Select the answer within 20 seconds. If it is correct, the quizmaster clicks the player or team who answered. They earn 100 points plus 5 for every second left.</p>' +
        '<p class="neon-age-note"><strong>18+</strong> Turn on explicit reactions in Quiz Settings if you want strong language.</p>';
    }
    dialog.dataset.panel = panel;
    dialog.innerHTML = '<div class="neon-dialog-header"><h2 id="menu-dialog-title">' + titles[panel] + '</h2>' +
      '<button class="neon-dialog-close" type="button" aria-label="Close" autofocus>' + icon("close") +
      '</button></div><div class="neon-dialog-content">' + body + '</div>';
    dialog.querySelector(".neon-dialog-close").addEventListener("click", function close() { dialog.close(); });
    dialog.querySelectorAll("[data-round-choice]").forEach(function bindRound(button) {
      button.addEventListener("click", function choose() {
        dialog.close();
        openTeamSetup(button.dataset.roundChoice);
      });
    });
    if (panel === "settings") {
      configureShow(dialog);
      document.getElementById("settings-sound").addEventListener("click", toggleSound);
      updateSoundToggle();
    }
    const resetPlayed = dialog.querySelector('#reset-played');
    if (resetPlayed) resetPlayed.addEventListener('click', function () {
      if (!window.confirm('Allow previously played questions in future games on this device? Scores will be kept.')) return;
      try { store.removeItem(QUESTION_HISTORY_KEY); }
      catch { resetPlayed.textContent = 'Unable to clear saved history'; return; }
      usedQuestionIds.clear();
      resetPlayed.textContent = 'Question history reset';
      resetPlayed.disabled = true;
    });
    dialog.showModal();
  }

  function renderSetup(focusLastInput) {
    var eraModes = Object.keys(modeRoundIds);
    var eraButtons = eraModes.concat("random").map(function setupEra(mode) {
      return '<button type="button" data-setup-mode="' + mode + '" aria-pressed="' + (selectedMode === mode) + '"' +
        (hasMode(mode) ? '' : ' disabled title="This era is available in the database-backed quiz"') + '>' +
        escapeHtml(mode === "random" ? "All eras" : modeLabels[mode]) + '</button>';
    }).join("");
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
          '<p>Add 2 to ' + MAX_TEAMS + ' players or teams. 18+ · Explicit voice is optional.</p>' +
        '</div>' +
        '<section class="setup-era-picker" aria-labelledby="setup-era-heading">' +
          '<h2 id="setup-era-heading">Choose an era</h2>' +
          '<div class="setup-era-options" role="group" aria-labelledby="setup-era-heading">' + eraButtons + '</div>' +
          (eraModes.every(hasMode) ? '' : '<p class="setup-era-note">Some eras are unavailable. Refresh to try again.</p>') +
        '</section>' +
        '<div class="length-picker"><label for="round-length">Questions per era</label>' +
        '<select id="round-length">' + [5,10,25,50].map(n => '<option value="' + n + '"' + (roundLength === n ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
        '<p id="game-summary" aria-live="polite"></p></div>' +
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
    const lengthPicker = document.getElementById('round-length');
    function updateSummary() {
      const available = filterUnusedRounds(window.QUESTION_ROUNDS, readUsedQuestionIds())
        .filter(r => selectedMode === 'random' || r.id === modeRoundIds[selectedMode]);
      const total = available.reduce((sum,r) => sum + Math.min(roundLength,r.questions.length),0);
      document.getElementById('game-summary').textContent = total ? available.length + (available.length === 1 ? ' era' : ' eras') + ' · ' + total + (total === 1 ? ' question' : ' questions') + ' · 20s each' : 'Choose another era or reset played questions in Quiz Settings.';
    }
    lengthPicker.addEventListener('change', () => { roundLength = Number(lengthPicker.value); updateSummary(); });
    updateSummary();
    var form = document.getElementById("team-form");
    var eraButtons = Array.from(app.querySelectorAll("[data-setup-mode]"));
    eraButtons.forEach(function bindEra(button) {
      button.addEventListener("click", function switchEra() {
        if (!hasMode(button.dataset.setupMode)) return;
        selectedMode = button.dataset.setupMode;
        updateSummary();
        eraButtons.forEach(function updateSelection(choice) {
          choice.setAttribute("aria-pressed", String(choice === button));
        });
        showFormError("");
      });
    });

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

    var beginQuiz = withQuestionHistory(startQuiz);
    document.getElementById("start-quiz").addEventListener("click", beginQuiz);
    document.getElementById("back-welcome").addEventListener("click", renderWelcome);

    form.addEventListener("keydown", function startOnEnter(event) {
      if (event.key === "Enter" && event.target.matches(".team-input")) {
        event.preventDefault();
        beginQuiz();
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

    var rounds = buildSelectedQuiz();
    if (!rounds.length) {
      showFormError(EXHAUSTED_MESSAGE);
      return;
    }
    state = createEmptyState();
    state.teams = validation.names.map(function makeTeam(name, index) {
      return { id: "team-" + index + "-" + Date.now(), name: name, score: 0, correct: 0, attempts: 0 };
    });
    state.streak = state.bestRun = 0;
    state.rounds = rounds;
    trackGameStart();
    renderGame();
  }

  function buildSelectedQuiz() {
    var rounds = window.QUESTION_ROUNDS;
    if (selectedMode !== "random") {
      rounds = rounds.filter(function isSelectedRound(round) {
        return round.id === modeRoundIds[selectedMode];
      });
    }

    var freshQuestions = filterUnusedRounds(rounds, readUsedQuestionIds());
    if (selectedMode === "random") freshQuestions = window.QuizCore.shuffle(freshQuestions);
    return window.QuizCore.buildQuizRounds(freshQuestions, roundLength);
  }

  function filterUnusedRounds(rounds, usedIds) {
    return rounds.map(function removeUsedQuestions(round) {
      return Object.assign({}, round, { questions: filterUnusedQuestions(round.questions, usedIds) });
    }).filter(function hasFreshQuestions(round) { return round.questions.length > 0; });
  }

  function filterUnusedQuestions(questions, usedIds) {
    return questions.filter(function isFresh(question) { return !usedIds.has(question.id); });
  }

  function withQuestionHistory(openQuestion) {
    return function reserveQuestion() {
      if (!navigator.locks) {
        openQuestion();
        return;
      }

      // Other tabs may be drawing from the same browser history.
      var screen = app.firstElementChild;
      var enteredLock = false;
      function openOnCurrentScreen() {
        if (app.firstElementChild === screen) openQuestion();
      }
      navigator.locks.request(QUESTION_HISTORY_KEY, function openWithLock() {
        enteredLock = true;
        openOnCurrentScreen();
      }).catch(function handleLockError(error) {
        if (enteredLock) console.error(error);
        else openOnCurrentScreen();
      });
    };
  }

  function markQuestionShown(id) {
    var usedIds = readUsedQuestionIds();
    if (usedIds.has(id)) return;
    usedIds.add(id);
    try {
      store.setItem(QUESTION_HISTORY_KEY, JSON.stringify(Array.from(usedIds)));
    } catch (error) {
      // Keep tracking questions in this tab if persistent browser storage is unavailable.
    }
  }

  function readUsedQuestionIds() {
    try {
      var ids = JSON.parse(store.getItem(QUESTION_HISTORY_KEY) || "[]");
      if (Array.isArray(ids)) ids.forEach(function remember(id) { usedQuestionIds.add(id); });
    } catch (error) {
      // Use the history already tracked in this tab.
    }
    return usedQuestionIds;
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

  function awaitingScoreRecipient() {
    return Boolean(state.answerLocked && state.answerResult && state.answerResult.isCorrect && !state.answerResult.awardedTeamId);
  }

  function displayedTeam() {
    var awardedTeamId = state.answerResult && state.answerResult.awardedTeamId;
    return state.teams.find(function isAwarded(team) { return team.id === awardedTeamId; }) || getActiveTeam();
  }

  function fitQuestion() {
    const title = app.querySelector('.game-question-title');
    if (!title) return;
    title.style.removeProperty('font-size');
    if (matchMedia('(max-width:830px),(max-height:450px),(max-aspect-ratio:1.15)').matches) return;
    const range = document.createRange();
    range.selectNodeContents(title);
    const panel = title.closest('.game-question-display');
    const feedback = panel.querySelector('.answer-feedback');
    let size = parseFloat(getComputedStyle(title).fontSize);
    while (size > 15) {
      const text = range.getBoundingClientRect();
      const box = panel.getBoundingClientRect();
      const lower = feedback ? feedback.getBoundingClientRect().top : box.bottom;
      if (text.top >= box.top && text.bottom <= lower && text.left >= box.left && text.right <= box.right) break;
      title.style.fontSize = (--size) + 'px';
    }
  }
  window.addEventListener('resize', fitQuestion);

  function announceRound(round) {
    const current = state;
    setScreenMarkup('<section class="show-count" aria-label="Round introduction">' +
      '<p>ROUND ' + (state.roundIndex + 1) + ' / ' + state.rounds.length + '</p>' +
      '<h1>' + escapeHtml(round.name) + '</h1>' +
      '<p>' + round.questions.length + ' questions · 20 seconds each</p>' +
      '<button type="button" class="primary-button">Start now</button></section>', 'game');
    const skip = app.querySelector('.show-count button');
    function start() {
      if (state !== current || !skip.isConnected) return;
      clearTimeout(autoStart);
      renderGame();
    }
    const autoStart = setTimeout(start, 1800);
    skip.onclick = start;
    skip.focus({preventScroll:true});
  }

  function renderGame() {
    if (!state.questionIndex && !state.answerLocked && state.introRound !== getCurrentRound() && !quietMotion()) {
      state.introRound = getCurrentRound();
      announceRound(state.introRound);
      return;
    }
    var round = getCurrentRound();
    var question = getCurrentQuestion();
    markQuestionShown(question.id);
    var activeTeam = displayedTeam();
    var needsRecipient = awaitingScoreRecipient();
    var totalRoundQuestions = round.questions.length;
    var optionLetters = ["A", "B", "C", "D"];

    var answers = question.options.map(function answerButton(option, index) {
      var classes = ["answer-button", "game-cut-button"];
      var isSelected = state.answerResult && state.answerResult.selected === option;
      var isCorrectAnswer = state.answerLocked && option === state.answerResult.answer;

      if (state.answerLocked) classes.push("is-locked");
      if (isSelected) classes.push("is-selected");
      if (isCorrectAnswer) classes.push("is-correct");
      if (isSelected && !state.answerResult.isCorrect) classes.push("is-incorrect");
      if (option.length > 22) classes.push("has-long-label");
      if (option.length > 33) classes.push("has-extra-long-label");

      return (
        '<button class="' + classes.join(" ") + '" type="button" data-answer-index="' + index + '"' +
          (state.answerLocked || (database && !state.questionTicket) ? ' disabled' : '') + '>' +
          '<span class="game-button-face" aria-hidden="true"></span>' +
          '<span class="game-answer-label">' +
            '<span class="answer-letter">' + optionLetters[index] + '<span aria-hidden="true"> · </span></span>' +
            '<span class="answer-copy">' + escapeHtml(option) + '</span>' +
          '</span>' +
          '<span class="answer-state" aria-hidden="true"></span>' +
          (isCorrectAnswer ? '<span class="sr-only">Correct answer</span>' : '') +
          (isSelected && !state.answerResult.isCorrect ? '<span class="sr-only">Incorrect selection</span>' : '') +
        '</button>'
      );
    }).join("");

    var timerBulbs = Array.from({ length: 18 }, function bulb(_, index) {
      return '<i style="--bulb-angle:' + (index * 20) + 'deg"></i>';
    }).join("");
    var feedbackMarkup = state.answerLocked ? buildFeedbackMarkup() : "";
    var titleSize = question.question.length > 91 ? " is-extra-long" : (question.question.length > 60 ? " is-long" : "");
    var eraSize = round.name.length > 13 ? " is-wide-era" : "";

    document.documentElement.style.setProperty("--round-accent", round.accent || "#c8ff19");
    setScreenMarkup(
      '<section class="game-screen game-reference" aria-label="Last Orders gameplay">' +
        '<header class="game-reference-bar">' +
          '<button class="game-wordmark" id="game-home" type="button" aria-label="Return to start screen"><span class="sr-only">Last Orders</span></button>' +
          '<div class="game-round-badge' + eraSize + '"><span>ROUND ' + (state.roundIndex + 1) + ' / ' + state.rounds.length + '</span>' +
            '<span class="game-round-dot" aria-hidden="true">•</span><strong>' + escapeHtml(round.name) + '</strong>' +
          '</div>' +
          '<div class="game-team-card">' +
            '<div class="active-team">' +
              '<div class="game-team-caption"><span>TEAM:</span> <strong title="' + escapeHtml(activeTeam.name) + '">' + escapeHtml(activeTeam.name) + '</strong></div>' +
              '<div class="game-score"><b>' + activeTeam.score.toLocaleString() + '</b><small>PTS</small></div>' +
            '</div>' +
            '<button class="game-sound" id="game-sound" type="button" aria-pressed="false">' + icon("sound") + '<span></span></button>' +
          '</div>' +
        '</header>' +

        '<div class="game-stage">' +
          '<div class="game-art" aria-hidden="true"><i class="game-art-speaker"></i><i class="game-art-vinyl"></i>' +
            '<i class="game-art-bolt game-art-bolt-green"></i><i class="game-art-bolt game-art-bolt-pink"></i></div>' +
          '<aside class="timer-panel">' +
            '<div class="timer-ring" id="timer-ring" role="timer" aria-label="' + state.timeLeft + ' seconds remaining" style="--timer-progress:' + (state.timeLeft / TIMER_SECONDS) + '">' +
              '<span class="game-timer-track" aria-hidden="true"></span>' +
              '<span class="game-timer-bulbs" aria-hidden="true">' + timerBulbs + '</span>' +
              '<div class="timer-value" id="timer-value">' + state.timeLeft + '</div>' +
            '</div>' +
          '</aside>' +

          '<div class="question-panel">' +
            '<div class="game-question-display' + (feedbackMarkup ? ' has-feedback' : '') + '">' +
              '<p class="sr-only question-progress">Question ' + (state.questionIndex + 1) + ' of ' + totalRoundQuestions + '</p>' +
              '<h1 class="game-question-title' + titleSize + '">' + escapeHtml(question.question) + '</h1>' +
              feedbackMarkup +
            '</div>' +
            '<div class="answers-grid">' + answers + '</div>' +
          '</div>' +

          '<aside class="game-sidebar" aria-label="Player scores and next question">' +
            '<div class="scoreboard-panel' + (needsRecipient ? ' is-awaiting-award' : '') + '">' +
              (needsRecipient ? '<div class="scoreboard-heading game-award-heading" id="quiz-award-instructions"><span>Pick team · +' + state.answerResult.points + ' PTS</span></div>' :
                '<button class="scoreboard-heading" id="add-points" type="button" aria-label="Add bonus points to the current player or team" title="Add bonus points"><span>Bonus points</span>' + icon("arrow") + '</button>') +
              '<ol class="mini-leaderboard" style="--team-count:' + state.teams.length + '">' + buildMiniLeaderboard(activeTeam.id) + '</ol>' +
            '</div>' +
            '<button class="game-next game-cut-button" id="next-question" type="button"' + (state.answerLocked && !needsRecipient ? '' : ' disabled') + '>' +
              '<span class="game-button-face" aria-hidden="true"></span><span class="game-next-label">' + (state.answerLocked ? getNextButtonLabel() : "NEXT QUESTION") + '</span>' +
            '</button>' +
          '</aside>' +
        '</div>' +
      '</section>',
      "game"
    );

    app.querySelectorAll("[data-answer-index]").forEach(function bindAnswer(button) {
      button.addEventListener("click", submitAnswer);
    });

    document.getElementById("game-home").addEventListener("click", function goHomeFromGame() { homeButton.click(); });
    document.getElementById("game-sound").addEventListener("click", toggleSound);
    var addPointsButton = document.getElementById("add-points");
    if (addPointsButton) addPointsButton.addEventListener("click", addManualPoints);
    var recipientButtons = app.querySelectorAll("[data-award-team]");
    recipientButtons.forEach(function bindRecipient(button) {
      button.addEventListener("click", function creditAnswer() { awardAnswerTo(button.dataset.awardTeam); });
    });
    updateSoundToggle();

    const badge = app.querySelector('.game-round-badge');
    const progress = app.querySelector('.question-progress');
    if (badge && progress) {
      const count = document.createElement('small');
      count.className = 'quiz-position';
      count.setAttribute('aria-hidden','true');
      count.textContent = progress.textContent;
      badge.appendChild(count);
    }
    fitQuestion();
    requestAnimationFrame(fitQuestion);
    const track = document.createElement('div');
    track.className = 'show-progress';
    track.setAttribute('aria-hidden', 'true');
    track.style.setProperty('--done', (100 * (state.questionIndex + 1) / round.questions.length) + '%');
    if (badge) badge.append(track);
    const title = app.querySelector('.game-question-title');
    if (!state.answerLocked && title) {
      title.tabIndex = -1;
      title.focus({preventScroll:true});
      if (!state.questionIndex) app.querySelector('.game-screen').classList.add('opening');
    }
    var nextButton = document.getElementById("next-question");
    nextButton.addEventListener("click", withQuestionHistory(advanceQuestion));
    if (needsRecipient) {
      recipientButtons[0].focus({preventScroll:true});
      const awardHeading = document.getElementById('quiz-award-instructions');
      if (awardHeading && awardHeading.getBoundingClientRect().bottom > window.innerHeight - 45) {
        awardHeading.scrollIntoView({block:'center'});
      }
    } else if (state.answerLocked) {
      nextButton.focus({ preventScroll: true });
    } else {
      window.scrollTo(0, 0);
      startCurrentQuestion();
    }
  }

  function buildMiniLeaderboard(activeTeamId) {
    var teamSymbols = ["★", "◉", "▣", "ϟ", "♫", "☆"];
    var needsRecipient = awaitingScoreRecipient();
    return window.QuizCore.rankTeams(state.teams).map(function leaderboardRow(team, index) {
      var isActive = team.id === activeTeamId;
      var points = team.score.toLocaleString();
      var row =
          '<span class="rank" aria-hidden="true">' + (isActive ? teamSymbols[0] : teamSymbols[(index % (teamSymbols.length - 1)) + 1]) + '</span>' +
          '<span class="team-name" title="' + escapeHtml(team.name) + '">' + escapeHtml(team.name) + '</span>' +
          '<strong' + (points.length > 4 ? ' class="is-wide-score"' : '') + '>' + points + '</strong>';
      if (needsRecipient) {
        row = '<button class="game-award-player" type="button" data-award-team="' + escapeHtml(team.id) +
          '" aria-label="Award ' + state.answerResult.points + ' points to ' + escapeHtml(team.name) + '">' + row + '</button>';
      }
      return '<li' + (isActive ? ' class="is-active" aria-current="true"' : '') + '>' + row + '</li>';
    }).join("");
  }

  function awardAnswerTo(teamId) {
    if (!awaitingScoreRecipient()) return;
    var team = state.teams.find(function matchRecipient(candidate) { return candidate.id === teamId; });
    if (!window.QuizCore.awardCorrectAnswer(state.answerResult, team)) return;
    renderGame();
    const score = app.querySelector('.game-score');
    if (score) score.classList.add('score-pop');
    announcePoints(team);
  }

  function addManualPoints() {
    if (awaitingScoreRecipient()) return;
    var activeTeam = displayedTeam();
    var input = window.prompt("How many points should be added to " + activeTeam.name + "?", "50");
    if (input === null) return;

    var points = Number(input.trim());
    var maxRemainingScore = state.rounds.length * QUESTIONS_PER_ROUND * window.QuizCore.calculateScore(TIMER_SECONDS);
    if (!/^\d+$/.test(input.trim()) || points <= 0 || !Number.isSafeInteger(activeTeam.score + points + maxRemainingScore)) {
      showToast("Enter a valid positive whole number of points");
      return;
    }

    activeTeam.score += points;
    var score = document.querySelector(".active-team b");
    if (score) score.textContent = activeTeam.score.toLocaleString();
    var board = app.querySelector(".mini-leaderboard");
    if (board) board.innerHTML = buildMiniLeaderboard(activeTeam.id);
    showToast("Added " + points.toLocaleString() + " points to " + activeTeam.name);
    announcePoints(activeTeam);
  }

  function buildFeedbackMarkup() {
    var result = state.answerResult;
    var heading;
    var explanation = result.explanation ? " " + result.explanation : "";
    var detail;
    var className;

    if (result.timedOut) {
      heading = "TIME’S UP";
      detail = "The answer was " + result.answer + ".";
      className = "is-timeout";
    } else if (result.isCorrect) {
      var recipient = result.awardedTeamId && displayedTeam();
      heading = recipient ? "+" + result.points + " PTS · " + recipient.name : (state.streak > 1 ? state.streak + " IN A ROW! +" : "CORRECT! +") + result.points + " PTS";
      detail = recipient ? (result.explanation || "Correct answer: " + result.answer + ".") :
        "Choose a team to award the points.";
      className = "is-correct";
    } else {
      heading = "NOT THIS TIME";
      detail = "The answer was " + result.answer + "." + explanation;
      className = "is-wrong";
    }

    return (
      '<div class="answer-feedback ' + className + '" role="status" aria-live="polite">' +
        '<div><strong>' + escapeHtml(heading) + '</strong><p>' + escapeHtml(detail) + '</p></div>' +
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
    if (!muted && !state.answerLocked && !state.answerPending) prepareAnswerAudio();
    var selectedIndex = Number(event.currentTarget.getAttribute("data-answer-index"));
    resolveAnswer(getCurrentQuestion().options[selectedIndex]);
  }

  async function checkLocalAnswer(question, selected) {
    localAnswers = localAnswers || loadLocalBankData("offline-answers.js", "LastOrdersOfflineAnswers");
    var key;
    try {
      key = (await localAnswers)[question.id];
    } catch (error) {
      localAnswers = null;
      throw error;
    }
    if (!key) throw new Error("Missing answer for " + question.id);
    return {
      answer: key.answer, explanation: key.explanation, timedOut: selected === null,
      isCorrect: selected === key.answer
    };
  }

  async function resolveAnswer(selected) {
    if (state.answerLocked || state.answerPending || (database && !state.questionTicket)) return;
    var question = getCurrentQuestion();
    var currentState = state;
    var timeLeft = state.questionDeadline ? secondsRemaining() : state.timeLeft;
    if (timeLeft === 0) selected = null;
    state.timeLeft = timeLeft;
    state.questionDeadline = 0;
    state.answerPending = true;
    if (selected !== null && !quietMotion()) {
      const button = Array.from(app.querySelectorAll('.answer-button')).find(b => b.querySelector('.answer-copy').textContent === selected);
      if (button) button.classList.add('locked-in');
    }
    clearTimer();
    updateTimerDisplay();
    app.querySelectorAll("[data-answer-index]").forEach(function lockChoice(button) { button.disabled = true; });
    var result;
    try {
      result = database ? await database.post("answer", { token: state.questionTicket, selected: selected }) :
        await checkLocalAnswer(question, selected);
      if (selected !== null && !quietMotion()) await new Promise(done => setTimeout(done, 320));
    } catch (error) {
      if (state !== currentState) return;
      state.answerPending = false;
      if (selected === null && error.status === 409 && Number.isFinite(error.remainingMs) && error.remainingMs > 0) {
        // The browser can reach zero just before the server if network delay is uneven.
        timeoutReveal = window.setTimeout(handleTimeout, error.remainingMs);
      } else if (database && error.status === 404) {
        state.questionTicket = null;
        showQuestionRetry("This question expired. Open it again to retry.", "RETRY QUESTION", startCurrentQuestion);
      } else {
        showQuestionRetry("Could not check the answer. Try again to keep your selection.", "RETRY ANSWER", function retryAnswer() {
          resolveAnswer(selected);
        });
      }
      return;
    }
    if (state !== currentState) return;
    if (Number.isInteger(result.secondsLeft)) state.timeLeft = result.secondsLeft;
    var points = result.isCorrect ? window.QuizCore.calculateScore(state.timeLeft) : 0;
    var activeTeam = getActiveTeam();
    state.streak = result.isCorrect ? (state.streak || 0) + 1 : 0;
    state.bestRun = Math.max(state.bestRun || 0, state.streak);
    state.answerLocked = true;
    state.answerResult = {
      selected: result.timedOut ? null : selected,
      isCorrect: result.isCorrect,
      timedOut: result.timedOut,
      answer: result.answer,
      explanation: result.explanation,
      points: points,
      awardedTeamId: null
    };

    if (!result.isCorrect) activeTeam.attempts += 1;

    renderGame();
    if (result.isCorrect) {
      celebrateCorrectAnswer();
      speakReaction(true);
    } else if (!result.timedOut) {
      playWrongAnswerReaction();
    }
  }

  function neonJackpot(winner) {
    const target = winner || app.querySelector('.answer-button.is-correct');
    if (!target) return;
    if (!winner) target.style.boxShadow = '0 0 8px #fff, 0 0 22px #26ffcf, 0 0 40px #008bff';
    if (!target.animate || quietMotion()) return;
    const rect = target.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'neon-jackpot';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;inset:0;z-index:60;overflow:hidden;pointer-events:none;';
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const colours = ['#20faff','#ff36cf','#ffde38','#9e67ff','#42ffad'];
    const radius = Math.min(innerWidth, innerHeight);
    function light(left, top, css) {
      const el = document.createElement('i');
      el.style.cssText = 'position:absolute;left:' + left + 'px;top:' + top + 'px;border-radius:99px;' + css;
      layer.appendChild(el);
      return el;
    }
    function burst(left, top, count, reach, delay) {
      for (let i = 0; i < count; i++) {
        const angle = (i + Math.random() * .55) * 360 / count;
        const distance = reach * (.48 + Math.random() * .65);
        const colour = colours[i % colours.length];
        const size = i % 3 ? Math.min(66, reach * .15) : 6;
        const ray = light(left, top, 'height:4px;width:' + size + 'px;color:' + colour +
          ';background:linear-gradient(90deg,transparent,currentColor,white);box-shadow:0 0 6px currentColor,0 0 14px currentColor;');
        const turn = 'translate(-50%,-50%) rotate(' + angle + 'deg) translateX(';
        ray.animate([
          {transform:turn + '8px) scale(.15)',opacity:0},
          {transform:turn + distance * .48 + 'px)',opacity:1,offset:.25},
          {transform:turn + distance + 'px) scale(.35)',opacity:0}
        ], {duration:720 + Math.random()*360, delay:delay + i%4*24, fill:'both', easing:'ease-out'});
      }
    }
    burst(x, y, 44, radius * .74, 0);
    burst(innerWidth * .11, innerHeight * .24, 18, radius * .34, 175);
    burst(innerWidth * .89, innerHeight * .24, 18, radius * .34, 265);
    const ring = light(x, y, 'width:18vmin;height:18vmin;border:3px solid white;box-shadow:0 0 12px #00ffff,inset 0 0 18px #ff00aa;');
    ring.animate([{transform:'translate(-50%,-50%) scale(.1)',opacity:1},
      {transform:'translate(-50%,-50%) scale(4)',opacity:0}], {duration:730,easing:'ease-out',fill:'forwards'});
    document.body.appendChild(layer);
    window.setTimeout(() => layer.remove(), 1500);
  }

  function celebrateCorrectAnswer() {
    neonJackpot();
    if (!muted && level()) playCorrectBuzzer();
    if (quietMotion()) return;

    var explosion = document.createElement("div");
    explosion.className = "money-explosion";
    explosion.setAttribute("aria-hidden", "true");
    explosion.innerHTML = Array(22).fill(0).map(function createNote(_, index) {
      return '<span class="money-note" style="--angle:' + (index * (360 / 22)) + 'deg;--distance:' + (150 + (index % 4) * 45) + 'px;--delay:' + ((index % 5) * 25) + 'ms">£50</span>';
    }).join("");
    document.body.appendChild(explosion);
    window.setTimeout(function removeExplosion() {
      explosion.remove();
    }, 1900);
  }

  function prepareAnswerAudio() {
    var AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return;

    try {
      if (!audioContext) audioContext = new AudioContextConstructor();
      if (audioContext.state === "suspended") {
        audioContext.resume().catch(function reportAudioError(error) {
          console.warn("Could not resume quiz audio.", error);
        });
      }
    } catch (error) {
      console.warn("Could not start quiz audio.", error);
    }
  }

  function playCorrectBuzzer() {
    if (!audioContext) return;
    var now = audioContext.currentTime;
    var gain = audioContext.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.22 * level()), now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    gain.connect(audioContext.destination);

    [523.25, 659.25, 783.99].forEach(function playTone(frequency, index) {
      var oscillator = audioContext.createOscillator();
      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(frequency, now + index * 0.12);
      oscillator.connect(gain);
      oscillator.start(now + index * 0.12);
      oscillator.stop(now + 0.74);
    });
  }

  function announcePoints(team) {
    if (!level()) return;
    if (muted) return;
    stopWrongAnswerReaction();
    prepareAnswerAudio();
    if (audioContext) {
      var now = audioContext.currentTime;
      [659.25, 987.77].forEach(function playChimeNote(frequency, index) {
        var start = now + index * 0.08;
        var oscillator = audioContext.createOscillator();
        var gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.09, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.2);
        oscillator.onended = function disconnect() { gain.disconnect(); };
      });
    }
    speakQuizLine(team.name + ", you are mint!", 1, 1.12, false);
  }

  function playWrongAnswerReaction() {
    if (!level()) return;
    if (muted) return;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    var answer = state.answerResult;
    wrongAnswerAudio.currentTime = 0;
    wrongAnswerAudio.play().catch(function playFallback() {
      if (muted || state.screen !== "game" || state.answerResult !== answer) return;
      var delay = playWrongBuzzer();
      wrongAnswerVoiceTimer = window.setTimeout(function speakWrongAnswer() {
        wrongAnswerVoiceTimer = null;
        if (state.screen === "game" && state.answerResult === answer) speakReaction(false);
      }, delay);
    });
  }

  function playWrongBuzzer() {
    if (!audioContext) return 0;
    var now = audioContext.currentTime;
    var gain = audioContext.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.13 * level()), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    gain.connect(audioContext.destination);

    var oscillator = audioContext.createOscillator();
    oscillator.type = "sawtooth";
    oscillator.frequency.setValueAtTime(158, now);
    oscillator.frequency.exponentialRampToValueAtTime(108, now + 0.38);
    oscillator.connect(gain);
    oscillator.start(now);
    oscillator.stop(now + 0.4);
    wrongAnswerBuzzer = oscillator;
    oscillator.onended = function done() {
      if (wrongAnswerBuzzer === oscillator) wrongAnswerBuzzer = null;
      gain.disconnect();
    };
    return 460;
  }

  function stopWrongAnswerReaction() {
    if (wrongAnswerAudio) wrongAnswerAudio.pause();
    if (wrongAnswerBuzzer) {
      wrongAnswerBuzzer.stop();
      wrongAnswerBuzzer = null;
    }
    window.clearTimeout(wrongAnswerVoiceTimer);
    wrongAnswerVoiceTimer = null;
  }

  async function startCurrentQuestion() {
    if (!wrongAnswerAudio) {
      wrongAnswerAudio = new Audio("audio/wrong-answer.wav");
      wrongAnswerAudio.volume = level();
      wrongAnswerAudio.preload = "auto";
    }
    var durationMs = TIMER_SECONDS * 1000;
    if (database) {
      var currentState = state;
      var requestedAt = performance.now();
      try {
        var ticket = await database.post("question", { id: getCurrentQuestion().id });
        if (state !== currentState) return;
        state.questionTicket = ticket.token;

        var roundTrip = performance.now() - requestedAt;
        var responseDelay = Date.now() - ticket.issuedAt;
        // If the device clocks disagree, estimate one-way delay from the round trip.
        if (responseDelay < 0 || responseDelay > roundTrip + 2) responseDelay = roundTrip / 2;
        durationMs = Math.max(0, ticket.durationMs - responseDelay);
      } catch (_) {
        if (state !== currentState) return;
        showQuestionRetry("Could not open this question. Try again to keep your game.", "RETRY QUESTION", startCurrentQuestion);
        return;
      }
      if (durationMs > 0) {
        app.querySelectorAll("[data-answer-index]").forEach(function unlockChoice(button) { button.disabled = false; });
      }
    }
    startTimer(durationMs);
  }

  function showQuestionRetry(message, label, retry) {
    showToast(message);
    var button = document.getElementById("next-question");
    var buttonLabel = button.querySelector(".game-next-label");
    buttonLabel.textContent = label;
    button.disabled = false;
    button.addEventListener("click", function retryOnce() {
      button.disabled = true;
      buttonLabel.textContent = "NEXT QUESTION";
      retry();
    }, { once: true });
    button.focus({ preventScroll: true });
  }

  function secondsRemaining() {
    return Math.max(0, Math.ceil((state.questionDeadline - performance.now()) / 1000));
  }

  function startTimer(durationMs) {
    clearTimer();
    state.questionDeadline = performance.now() + durationMs;
    state.timeLeft = secondsRemaining();
    updateTimerDisplay();
    if (!state.timeLeft) {
      handleTimeout();
      return;
    }

    timerInterval = window.setInterval(function tickTimer() {
      var secondsLeft = secondsRemaining();
      if (secondsLeft !== state.timeLeft) {
        state.timeLeft = secondsLeft;
        updateTimerDisplay();
      }
      if (!secondsLeft) handleTimeout();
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
    resolveAnswer(null);
  }

  function clearTimer() {
    window.clearTimeout(timeoutReveal);
    timeoutReveal = null;
    if (timerInterval) {
      window.clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function advanceQuestion() {
    if (!state.answerLocked || awaitingScoreRecipient()) return;
    stopWrongAnswerReaction();

    var usedIds = readUsedQuestionIds();
    var round = getCurrentRound();
    var nextIndex = state.questionIndex + 1;
    round.questions = round.questions.slice(0, nextIndex)
      .concat(filterUnusedQuestions(round.questions.slice(nextIndex), usedIds));
    refreshFutureRounds(usedIds);

    state.turnIndex += 1;
    var atRoundEnd = nextIndex >= round.questions.length;
    var atQuizEnd = atRoundEnd && state.roundIndex >= state.rounds.length - 1;

    if (atQuizEnd) {
      renderFinalResults();
      return;
    }

    if (atRoundEnd) {
      renderRoundResults();
      return;
    }

    state.questionIndex = nextIndex;
    resetQuestionState();
    renderGame();
  }

  function refreshFutureRounds(usedIds) {
    var nextRoundIndex = state.roundIndex + 1;
    state.rounds = state.rounds.slice(0, nextRoundIndex)
      .concat(filterUnusedRounds(state.rounds.slice(nextRoundIndex), usedIds));
  }

  function resetQuestionState() {
    state.timeLeft = TIMER_SECONDS;
    state.questionDeadline = 0;
    state.answerLocked = false;
    state.answerResult = null;
    state.answerPending = false;
    state.questionTicket = null;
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

    document.getElementById("continue-round").addEventListener("click", withQuestionHistory(function continueRound() {
      refreshFutureRounds(readUsedQuestionIds());
      if (state.roundIndex + 1 >= state.rounds.length) {
        renderFinalResults();
        return;
      }
      state.roundIndex += 1;
      state.questionIndex = 0;
      resetQuestionState();
      renderGame();
    }));
  }

  function renderFinalResults() {
    var winners = window.QuizCore.getWinners(state.teams);
    var isTie = winners.length > 1;
    var winnerNames = winners.map(function getName(team) { return team.name; }).join(" & ");
    saveLastScoreboard();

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
        '<p class="winner-line">' + (isTie ? 'share the crown with ' : 'won with ') + '<strong>' + winners[0].score.toLocaleString() + ' points!</strong></p>' +
        '<ol class="results-leaderboard final-leaderboard">' + buildLeaderboardRows(state.teams) + '</ol>' +
        '<div class="final-actions">' +
          '<button class="primary-button" id="restart-quiz" type="button">RESTART QUIZ ' + icon("arrow") + '</button>' +
          '<button class="secondary-button" id="change-teams" type="button">CHANGE TEAMS</button>' +
        '</div>' +
      '</section>',
      "final-results"
    );

    if (measuredGame) {
      measuredGame = false;
      countQuizEvent('game_complete');
      if (fromReel) countQuizEvent('facebook_game_complete');
    }
    const encore = document.createElement('p');
    encore.className = 'best-run';
    encore.textContent = 'Best run · ' + (state.bestRun || 0) + ' correct in a row';
    document.getElementById('restart-quiz').before(encore);
    neonJackpot(app.querySelector('.winner-crown') || app.querySelector('.final-screen h1'));
    document.getElementById("restart-quiz").addEventListener("click", withQuestionHistory(restartSameTeams));
    document.getElementById("change-teams").addEventListener("click", function changeTeams() {
      teamDraft = state.teams.map(function getName(team) { return team.name; });
      renderSetup(false);
    });
  }

  function restartSameTeams() {
    var rounds = buildSelectedQuiz();
    if (!rounds.length) {
      showToast(EXHAUSTED_MESSAGE);
      return;
    }
    state.teams = state.teams.map(function resetTeam(team) {
      return { id: team.id, name: team.name, score: 0, correct: 0, attempts: 0 };
    });
    state.streak = state.bestRun = 0;
    state.rounds = rounds;
    trackGameStart();
    state.roundIndex = 0;
    state.questionIndex = 0;
    state.turnIndex = 0;
    resetQuestionState();
    renderGame();
  }

  function readMutedPreference() {
    try {
      return store.getItem("last-orders-muted") === "true";
    } catch (error) {
      return false;
    }
  }

  function saveMutedPreference() {
    try {
      store.setItem("last-orders-muted", String(muted));
    } catch (error) {
      // The quiz still works when storage is unavailable.
    }
  }

  function saveLastScoreboard() {
    try {
      store.setItem("last-orders-last-scores", JSON.stringify({
        mode: modeLabels[selectedMode], teams: state.teams
      }));
    } catch (error) {
      // Final results still display when storage is unavailable.
    }
  }

  function readLastScoreboard() {
    try {
      var scores = JSON.parse(store.getItem("last-orders-last-scores") || "null");
      if (scores && typeof scores.mode === "string" && Array.isArray(scores.teams) && scores.teams.length &&
          scores.teams.every(function validTeam(team) {
            return team && typeof team.name === "string" && Number.isFinite(team.score) &&
              Number.isInteger(team.attempts) && Number.isInteger(team.correct);
          })) return scores;
    } catch (error) {
      // An older browser or unavailable storage can show the empty scoreboard.
    }
    return null;
  }

  function updateSoundToggle() {
    soundToggle.classList.toggle("is-muted", muted);
    soundToggle.setAttribute("aria-pressed", String(muted));
    soundToggle.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    soundLabel.textContent = muted ? "REACTIONS MUTED" : "REACTIONS ON";
    var gameSound = document.getElementById("game-sound");
    if (gameSound) {
      gameSound.classList.toggle("is-muted", muted);
      gameSound.setAttribute("aria-pressed", String(muted));
      gameSound.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
      gameSound.querySelector("span").textContent = muted ? "SOUND OFF" : "SOUND ON";
    }
    var menuSound = document.getElementById("menu-sound");
    if (menuSound) {
      menuSound.classList.toggle("is-muted", muted);
      menuSound.setAttribute("aria-pressed", String(muted));
      menuSound.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
    }
    var settingsSound = document.getElementById("settings-sound");
    if (settingsSound) {
      settingsSound.setAttribute("aria-pressed", String(muted));
      settingsSound.querySelector("span").textContent = muted ? "Sound reactions off" : "Sound reactions on";
    }
  }

  function speakReaction(isCorrect) {
    if (!preferences.voice || !level()) return;
    speakQuizLine(isCorrect ? "Clever cunt!" : "Thick fuck!", isCorrect ? 1.08 : 0.95, isCorrect ? 1.28 : 1.04);
  }

  function speakQuizLine(phrase, rate, pitch, interrupt = true) {
    if (!preferences.voice || !level() || muted || !("speechSynthesis" in window)) return;

    if (interrupt) window.speechSynthesis.cancel();
    var utterance = new SpeechSynthesisUtterance(phrase);
    var voices = window.speechSynthesis.getVoices().filter(voice => voice.localService);
    var preferredVoice = voices.find(function findBritishVoice(voice) {
      return /^en-GB/i.test(voice.lang);
    }) || voices.find(function findEnglishVoice(voice) {
      return /^en/i.test(voice.lang);
    });

    if (!preferredVoice) return;
    utterance.voice = preferredVoice;
    utterance.volume = level();
    utterance.rate = rate;
    utterance.pitch = pitch;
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

  function toggleSound() {
    muted = !muted;
    if (muted) {
      stopWrongAnswerReaction();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }
    saveMutedPreference();
    updateSoundToggle();
    showToast(muted ? "Sound off" : "Sound on");
  }

  soundToggle.addEventListener("click", toggleSound);

  homeButton.addEventListener("click", function goHome() {
    if (state.screen === "welcome") return;
    var inProgress = ["game", "round-results"].indexOf(state.screen) !== -1;
    if (inProgress && !window.confirm("Leave this quiz and return to the start screen?")) return;
    stopWrongAnswerReaction();
    clearTimer();
    state = createEmptyState();
    teamDraft = ["", ""];
    renderWelcome();
  });

  window.addEventListener('beforeunload', event => {
    if (!['game','round-results'].includes(state.screen)) return;
    event.preventDefault();
    event.returnValue = true;
  });

  updateSoundToggle();
  renderWelcome();
  const prior = analyticsChoice();
  if (prior === true) changeAnalytics(true);
  else if (prior === null && typeof HTMLDialogElement !== 'undefined') analyticsPrompt();
  window.addEventListener('storage', event => {
    if ((event.key === consentKey || event.key === null) && analyticsChoice() !== true) changeAnalytics(false);
  });
})();
