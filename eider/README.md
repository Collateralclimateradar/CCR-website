# Habits and sleep

A private habit and sleep journal for one person, built as a single HTML page.

- `npm install`, then `npm run dev` to work on it and `npm run build` to make `dist/index.html`.
- `npm test` runs the logic tests. `npx playwright test --trace off` runs the built page in a browser (build first).
- On claude.ai the page keeps the journal in its owner's private area of the page database (`src/data/account.ts`). Opened anywhere else, it keeps it in that browser (`src/data/repo.ts`).
- The published page declares the `db`, `user`, `downloads` and `ui` capabilities.
