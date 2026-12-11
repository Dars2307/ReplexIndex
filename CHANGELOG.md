# Changelog

## 2.0.1 — 2026-12-11

- Ask AI requests clarification before broadening ambiguous searches that could lead to harmful recommendations. Standard GitHub search behaves as before.
- Search results now distinguish repos the AI rated from strong matches and clearly mark results that were not rated.
- Duplicate or out-of-pool AI verdicts are ignored. The patch does not change the database, search quota, or deployment settings.
