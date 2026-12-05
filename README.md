# Last Orders — Music Pub Quiz

A team music quiz built with HTML, CSS, JavaScript and SQLite. The quiz runs locally.

## Run it

On Windows with Node.js 24 or newer installed, double-click **OPEN QUIZ.cmd**. It starts the local quiz server and opens the quiz in your default browser.

You can also start the server from this folder:

```bash
npm start
```

Then open <http://127.0.0.1:4173>.

Opening `index.html` directly or through a local static preview such as VS Code Live Server plays a copy of the same six-era question bank. Use the launcher or quiz server for server-checked answers.

## Hosting

Run `npm start` on a Node.js 24+ host with `data/music-quiz.sqlite` in the application directory. The server exposes only the game assets and quiz API. On a managed host, set `QUIZ_BIND_HOST=0.0.0.0` and use the platform-provided `PORT`. Behind HTTPS, set `QUIZ_PUBLIC_ORIGIN` to the quiz's public origin. The hosting and DNS providers configure the hostname and TLS certificate.

## Test it

```bash
npm test
```

## Host notes

- Add at least two unique team names, then start the quiz.
- Select the answer, then click the player or team who got it right in the score table. The quizmaster awards 100 points plus 5 points for every second left when the answer was submitted.
- Awarding answer or bonus points plays a short chime and says the team name followed by “you are mint!”
- The timer is 20 seconds. A timeout reveals the answer silently.
- An incorrect answer plays a low game-show buzzer followed by the host saying “Thick fuck!”
- Correct answers trigger a game-show buzzer, a spoken reaction and an animated burst of £50 notes. Use the sound control to mute reactions.
- The quiz randomly draws up to 50 unused questions per selected era and shuffles answer positions. All eras also shuffles the order of the rounds.
- Between answers, use the Team Turn header to award a positive whole-number bonus to the current player or team.
- Pick 1960s, 1970s, 1980s, 1990s, 2000s, 2010s–2020s, or All eras from the setup screen.
- A question is saved to browser history as soon as it appears, including when you leave before answering. Exhausted eras stop drawing questions. Each browser address keeps its own history.
- A mode only uses a source round explicitly mapped to it; unavailable eras show an exhaustion/unavailable message rather than silently loading questions from another decade.

## Supplied question bank

`data/music-quiz.sqlite` holds all 800 supplied entries. The `questions` table stores the original numbering, wording, era, category, difficulty and review status. The `answers` table stores one answer and an optional explanation per question. The server returns the key for the current question after a submitted choice or the 20-second timeout.

Duplicate entries and questions flagged for review are kept for reference and skipped during gameplay. The review report lists the era counts and the source numbers that need attention.

```bash
npm run validate-questions
npm run validate-questions -- --write-report
```

`npm run build-database` imports the numbered files in [`staging`](staging/README.md) in one transaction and rejects conflicting changes to saved records. It also refreshes the offline questions and their separate answer key from the approved entries.

## Audio credit

The wrong-answer clip combines an original buzzer with generated speech from the Piper Northern English Male voice. The clip is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The voice uses Google, Inc.’s [OpenSLR SLR83 dataset](https://www.openslr.org/83/). [Piper voice model card](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_GB/northern_english_male/medium/MODEL_CARD)
