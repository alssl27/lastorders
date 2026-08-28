/* Tiny zero-dependency development server. Run with: npm start */
"use strict";

var http = require("http");
var fs = require("fs");
var path = require("path");

var root = __dirname;
var port = Number(process.env.PORT) || 4173;
var types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

http.createServer(function serve(request, response) {
  var pathname = decodeURIComponent((request.url || "/").split("?")[0]);
  var requested = pathname === "/" ? "/index.html" : pathname;
  var filePath = path.resolve(root, "." + requested);

  if (filePath.indexOf(root) !== 0) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, function sendFile(error, data) {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }
    response.writeHead(200, { "Content-Type": types[path.extname(filePath)] || "application/octet-stream", "Cache-Control": "no-store" });
    response.end(data);
  });
}).listen(port, "127.0.0.1", function announce() {
  console.log("Last Orders is running at http://127.0.0.1:" + port);
});
