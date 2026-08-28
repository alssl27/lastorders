# Last Orders — Music Pub Quiz

A complete, dependency-free team music quiz built with HTML, CSS and JavaScript.

## Run it

On Windows, double-click **OPEN QUIZ.cmd**. It opens the quiz in your default web browser.

You can open `index.html` directly, or run the included local server:

```bash
npm start
```

Then open <http://127.0.0.1:4173>.

## Test it

```bash
npm test
```

## Host notes

- Add at least two unique team names, then start the quiz.
- Teams take turns. A correct answer earns 100 points plus 5 points for every second left.
- The timer is 20 seconds. A timeout reveals the answer but does not trigger a voice reaction.
- The rude answer reactions use the browser's built-in speech synthesis. Use the prominent sound control in the header to mute them.
- The bank contains 300 unique questions across seven rounds. Every game randomly selects five questions per round (35 total), and answer positions are shuffled too.

## Add questions

Edit `questions.js`. Each question needs a unique `id`, a `question`, four `options`, an `answer` that exactly matches one option, and a short `fact` shown after answering.
