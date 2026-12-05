# Supplied question sources

The twelve `source-*.json` files contain the four supplied 200-question batches, in six original era groups. Each entry stores the original number, wording, answer and era. Category, difficulty, three distractors, and a `factKey` were added for gameplay. The same `factKey` identifies the same underlying fact even when its wording changes. `reviewNote` explains why an item requires review, and `reviewSource` can point to supporting evidence. `playableText` and `wordingSource` store evidence-backed clarifications separately from the original wording.

Run `npm run build-database -- --check` to check the staged records, `npm run build-database` to import them, and `npm run validate-questions -- --write-report` to reproduce the saved review report.

The generated draft files in this folder are outside the supplied bank. The database importer reads only the twelve source files.
