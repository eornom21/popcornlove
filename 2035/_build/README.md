# 2035 league site (popcornlove.net/2035)

The fantasy league's record book and rule sheet. Started Dec 23, 2026.

## What is where
- `../index.html` is the whole app: markup, styles and script. Each section is one function in `V` (home, champions, standings, h2h, records, robbed, ledger, seasons, managers, drafts, rules). Add a section by adding a function there and a line in `SECTIONS`.
- `../data.js` holds every number the page shows. `../draft.js` holds the draft boards and grades (loaded only on the Drafts page). Both are written by `build.py`; never edit them by hand.
- `../img/` pictures (Higgsfield originals are listed in `art_sources.tsv`), `../fonts/` the four typefaces (League Gothic, Barlow, Barlow Semi Condensed, Cinzel; all SIL Open Font License).
- `rules.html` is the rule sheet. After editing it, paste it into the `<template id="rules-src">` block in `../index.html`.
- `seasons/<year>.json` one cleaned file per season: first names only, scores, brackets, draft boards, Yahoo settings.

## Rebuilding
The raw Yahoo pulls are private and are not in this repo (they carry manager nicknames).
1. `python3 2035/_build/clean.py <folder with the raw pulls>` writes `seasons/*.json`.
2. `python3 2035/_build/draftgrades.py <folder with nflverse stats>` writes `draftgrades.json` (needs `ids.csv`, `ps<year>.csv` through 2023, `w<year>.csv` from 2024).
3. `python3 2035/_build/build.py` writes `data.js` and `draft.js`.
4. `python3 2035/_build/verify.py` checks every record and point total against Yahoo's own, and the champions and the 2026 ledger against what is on file. It must print 0 failed.
5. Bump the `?v=` stamp on `data.js` and `draft.js` in `../index.html`, commit, push.

Folders starting with `_` are not published. More notes: claude.ai project "Fantasy Football", doc `claude/record_book_site.md`.
