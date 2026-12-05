/* Local Last Orders server. Run with npm start. */
"use strict";

var http = require("node:http");
var fs = require("node:fs");
var path = require("node:path");
var childProcess = require("node:child_process");
var openBank = require("./question-bank-adapter.js").openBank;

var port = Number(process.env.PORT) || 4173;
var bindHost = process.env.QUIZ_BIND_HOST || "127.0.0.1";
var address = "http://127.0.0.1:" + port;
var publicOrigin = process.env.QUIZ_PUBLIC_ORIGIN ? new URL(process.env.QUIZ_PUBLIC_ORIGIN).origin : null;
var openBrowserOnStart = process.argv.includes("--open");
var bank = openBank();
var publicFiles = {
  "/": ["index.html", "text/html"],
  "/index.html": ["index.html", "text/html"],
  "/styles.css": ["styles.css", "text/css"],
  "/neon-menu.css": ["neon-menu.css", "text/css"],
  "/game-reference.css": ["game-reference.css", "text/css"],
  "/game-decoration.css": ["game-decoration.css", "text/css"],
  "/design/neon-pub-menu.png": ["design/neon-pub-menu.png", "image/png"],
  "/design/quiz-gameplay-concept.png": ["design/quiz-gameplay-concept.png", "image/png"],
  "/audio/wrong-answer.wav": ["audio/wrong-answer.wav", "audio/wav"],
  "/quiz-core.js": ["quiz-core.js", "text/javascript"],
  "/app.js": ["app.js", "text/javascript"],
  "/questions.js": ["questions.js", "text/javascript"]
};

function send(response, status, type, body) {
  response.writeHead(status, {
    "Content-Type": type.startsWith("text/") || type === "application/json" ? type + "; charset=utf-8" : type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(body);
}

function json(response, status, body) {
  send(response, status, "application/json", JSON.stringify(body));
}

async function readJson(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers["content-type"] || "")) {
    throw new Error("Expected application/json");
  }
  var body = "";
  request.setEncoding("utf8");
  for await (var chunk of request) {
    body += chunk;
    if (body.length > 4096) throw new Error("Request is too large");
  }
  var data = JSON.parse(body);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Expected a JSON object");
  return data;
}

function browserBankScript() {
  return "window.QUESTION_ROUNDS = " + JSON.stringify(bank.getRounds()) + ";\n" +
    "window.QuizDatabase = { post: async function (route, body) {\n" +
    "  var response = await fetch('/api/' + route, {\n" +
    "    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)\n" +
    "  });\n" +
    "  if (!response.ok) {\n" +
    "    var error = new Error('Quiz request failed (' + response.status + ')');\n" +
    "    error.status = response.status;\n" +
    "    if (response.status === 409) error.remainingMs = (await response.json()).remainingMs;\n" +
    "    throw error;\n" +
    "  }\n" +
    "  return response.json();\n" +
    "} };\n";
}

var server = http.createServer(async function serve(request, response) {
  var route = (request.url || "/").split("?")[0];
  if (request.method === "GET" && route === "/api/health") {
    return json(response, 200, { application: "last-orders", database: Boolean(bank) });
  }
  if (bank && request.method === "POST" && ["/api/question", "/api/answer"].includes(route)) {
    if (request.headers.origin && request.headers.origin !== "http://" + request.headers.host && request.headers.origin !== publicOrigin) {
      return json(response, 403, { error: "Request must come from the quiz" });
    }
    var body;
    try { body = await readJson(request); } catch (error) {
      return json(response, 400, { error: error.message });
    }
    if (route === "/api/question") {
      var question = typeof body.id === "string" && bank.startQuestion(body.id);
      return question ? json(response, 200, question) : json(response, 404, { error: "Question unavailable" });
    }
    if (typeof body.token !== "string" || (body.selected !== null && typeof body.selected !== "string")) {
      return json(response, 400, { error: "Question token and choice required" });
    }
    var result = bank.answerQuestion(body.token, body.selected);
    return json(response, result.status, result.body);
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return send(response, 405, "text/plain", "Method not allowed");
  }
  if (bank && route === "/questions.js") {
    return send(response, 200, "text/javascript", browserBankScript());
  }
  var file = Object.hasOwn(publicFiles, route) && publicFiles[route];
  if (!file) return send(response, 404, "text/plain", "Not found");
  fs.readFile(path.join(__dirname, file[0]), function sendFile(error, data) {
    if (error) return send(response, 404, "text/plain", "Not found");
    send(response, 200, file[1], data);
  });
});

function launchBrowser() {
  var browser = childProcess.spawn("powershell.exe", [
    "-NoProfile", "-NonInteractive", "-Command", "Start-Process '" + address + "'"
  ], { windowsHide: true, stdio: "ignore" });
  browser.on("error", function reportLaunch(error) { console.error(error.message); });
}

server.on("error", async function handleListenError(error) {
  if (bank) bank.close();
  if (openBrowserOnStart && error.code === "EADDRINUSE") {
    try {
      var response = await fetch(address + "/api/health");
      var status = await response.json();
      if (status.application === "last-orders" && status.database === Boolean(bank)) {
        launchBrowser();
        return;
      }
    } catch (_) {
      // Report the original bind error below.
    }
  }
  console.error(error.message);
  process.exitCode = 1;
});

server.listen(port, bindHost, function announce() {
  console.log("Last Orders is running at " + (publicOrigin || address));
  if (openBrowserOnStart) launchBrowser();
});
