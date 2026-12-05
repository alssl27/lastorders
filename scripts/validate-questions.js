"use strict";

var fs = require("node:fs");
var path = require("node:path");
var sqlite = require("node:sqlite");
var builder = require("./build-question-database.js");

if (!fs.existsSync(builder.databasePath)) {
  console.error("Question database is missing. Run npm run build-database first.");
  process.exitCode = 1;
} else {
  var database = new sqlite.DatabaseSync(builder.databasePath, { readOnly: true });
  try {
    var report = builder.inspectDatabase(database, builder.loadSourceRecords());
    var json = JSON.stringify(report, null, 2) + "\n";
    if (report.valid && process.argv.includes("--write-report")) {
      fs.writeFileSync(path.join(path.dirname(builder.databasePath), "question-review.json"), json, "utf8");
    }
    process.stdout.write(json);
    if (!report.valid) process.exitCode = 1;
  } finally {
    database.close();
  }
}
