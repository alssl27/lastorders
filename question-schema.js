/*
 * Canonical question schema entry point for Node-based tools and tests.
 * The implementation lives with the database build utilities so importing,
 * persistence, validation, and CI all enforce the same rules.
 */
"use strict";

var schema = require("./scripts/question-bank-utils.js");

module.exports = schema;
