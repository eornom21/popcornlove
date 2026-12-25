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
5. `python3 2035/_build/stamp.py`, last: it bumps every `?v=` stamp, writes the Version line at the bottom of the pages and runs `make_sw.py`. Then commit and push.

Nate asked how he'd know he has the latest version (12/24): every page ends with its version time and a Check for the latest version button, and the phone Menu has the same button, and an open app that comes back to the front offers a newer version when there is one. On a slow signal a phone opens its saved copy, which can be a version behind (his was, that evening), so each opening also checks: it reloads once by itself if nobody has touched the page, else it shows the bar. Both read the stamp in `sw.js`, which is never saved on the phone, so a change pushed without a new stamp is invisible to them. The front page's "New in the book" cards are the `NEWEST` list in index.html.

## It is a home-screen app (added 12/23/2026)
The page can be added to a phone's home screen (`../manifest.webmanifest`, the icons, the Apple tags in `index.html`) and, once it has been opened, it opens with no signal. `../sw.js` does that; `make_sw.py` writes it and nobody edits it by hand.
- Run `make_sw.py` after every stamp bump, and after adding or replacing a font, a mascot or a banner picture. A phone only fetches the new page and numbers when the stamp changes.
- The page itself comes from the network when it answers within four seconds, otherwise from the saved copy. The numbers are saved under their stamp: a saved copy of the same stamp is used at once and refreshed in the background.
- Fonts, both sizes of mascot and the phone-size (`-800`) pictures are saved up front, each under a fingerprint of its contents, so a new version does not download them again. The computer-size (`-1600`) banners are saved as they are seen; with no signal the phone-size one stands in.
- It never takes over a page that is already open (no `skipWaiting`, no `clients.claim`): a new version starts the next time the app is opened from closed. That rule comes from the family holiday app, where a take-over cut off pictures on iPhones.
- The page registers `sw.js` 2.5 seconds after it loads, and only over https (or on this machine for tests).
- Tests: `python3 2035/_build/tests/offline_check.py` (every kind of page at phone and computer size with the network cut) and `python3 2035/_build/tests/update_check.py` (a slow host, a host that is down, and a new version arriving). Both must end OK. They run in Chrome's engine; the Mac's Safari test program cannot run this file at all, so the real proof is a phone.
- "Keep it on your phone" at the bottom of the front page tells people how to add it (hidden once it is opened from the home screen).

## The front page and the top bar (Nate, 12/23/2026)
Nate did not like "2035 Record Book" in small type at the top left beside the big title and the book. So the front page has no words in the top bar at all, and the book's cover carries 2035 in gold leaf: `img/cover-800.webp` and `cover-1600.webp` are a Higgsfield edit of the first cover picture (the edit's two tries are in Dropbox, `2035 Record Book/art/cover2035/`; the first is the one in use). Every other page shows a gold 2035 alone at the top left, which goes to the front page. `route()` sets `data-r` on the `<html>` tag, and that is how the style sheet knows it is the front page. The old `hero-*.webp` files are no longer used by the page; they stay for phones still holding an older copy.

## Charts and the share picture (added 12/23/2026)
- Bracket boxes (`bracketHTML`), the finish-by-year line on a manager page (`careerLine`), the finish grid and the points map on Standings (`finishGrid`, `pointsMap`; the points map is on each season page too).
- The finish grid's four colours were checked with a colour checker for even steps and readable numbers on the page's dark background: gold #E7B94C (champion), then one violet from light to dark, #D6CAFF (2nd or 3rd), #7257D6 (made the playoffs), #4A3890 (missed). Keep the grid on the page background, not on a panel, or the darkest step gets too close to what is behind it.
- On the points map, `pmPlace()` runs after every draw and on resize: teams that sit on top of each other are eased apart (9 px at most) so each mascot shows, then names are placed where they fit, and anyone whose name does not fit is named under the map. Exact numbers are in the standings table above it and in each mascot's hover note.
- "Share a picture" on a manager page or a head-to-head pair draws a 1080 by 1350 picture on the phone (`cardManager`, `cardPair`) and opens it with Share, Save and Close. Nothing is uploaded. If a number is added to a manager's tiles, add it there too if it belongs on the picture.

## Checking the layout
- `python3 2035/_build/tests/spillcheck.py` loads every page in `tests/routes.txt` at seven widths in Chrome's engine and reports any text that sticks out of its box. It must end with "0 with a problem".
- Chrome's engine is not enough. On 12/23/2026 Uncle Dave saw names run into the head-to-head grid while Chrome showed nothing wrong: Safari sizes a table column as if a picture with `max-width:100%` had no width (measured in its engine; the CSS rule book says to, so Firefox may do the same, which was not tested), so each name beside a mascot ran up to 18 px past its cell. `.face` now has `max-width:none`; keep it. On a Mac, `bash 2035/_build/tests/safari_check.sh 390` runs the same check in Safari's engine against the live page (it builds a small program from `tests/wk.swift`; nothing is downloaded).
- A size written into a tag (`style="width:28px"`) beats a stylesheet rule. A rule that must resize a mascot needs `!important` (the matchup card and the manager heading have it).

Folders starting with `_` are not published. More notes: claude.ai project "Fantasy Football", doc `claude/record_book_site.md`.

## This season page and the video player (Nate, 12/24/2026)

`#/now` ("This season") carries the current video in the page's own player, then the bracket and standings. The front page has a "Now showing" card for the same video (`#/now/play` starts it). Everything about the video is in `SHOW` in `index.html`: file, captions, poster (`img/<art>-800.webp` and `-1600.webp`), length and chapter times. The files are in `show/`; `show/index.html` is the address to text (https://popcornlove.net/2035/show/): it carries the preview picture (`show/og.jpg`) and forwards to `#/now`. For a new video use new file names, change `SHOW`, the wording in `show/index.html` and `og.jpg`, bump the stamp, run make_sw.py. The video is not saved for offline use; with no signal the player says so. Keep videos under about 40 MB (GitHub refuses files over 100).

## The loser bracket (Nate, 12/24/2026)

Under the championship bracket on the front page, on This season and on the 2026 season page. Yahoo does not schedule the bottom six in the playoffs, so their scores are not in `data.js`. They are typed into `LOSER_SCORES` in `index.html` by year, week and Yahoo team id, copied from https://loser-bracket.natemonroe21.workers.dev/api/state?week=16 (then 17) once that week is done and every team there says `official`. The pairings, winners and final work themselves out from the scores.

## Left on the bench (Nate, 12/24/2026)
"If you were to optimize your lineup every week… how many points did you leave on your bench versus the perfect lineup you could've set?" Pages `#/bench` (all time), `#/bench/<year>`, `#/bench/<year>/<manager id>`; a tile and a column on every manager page.
- **The number.** Lineup score = points scored divided by the most that week's own roster could have scored: QB, 2 WR, 2 RB, TE, one WR/RB/TE, K, DEF, the same every year since 2013. Injured-reserve spots don't count (they couldn't be started without a roster move). Rankings use the regular season only; playoff games are kept for the "would have won" lists.
- **"A loss the bench would have won"** puts the perfect lineup against the score the other team really had.
- **Where it comes from.** Yahoo has no such number. Each game's Yahoo matchup page shows both full rosters, bench included, back to 2013. 1,360 pages, read slowly from the signed-in browser (about one every five seconds; Yahoo cuts off a fast reader). The raw rosters are private: `lineups.json` stays out of this repo (Dropbox, `2035 Record Book/data/lineups/`). Old pages don't say what position a player was, so it comes from nflverse's player lists (by Yahoo id), plus any spot he was started at that season.
- **Rebuilding.** `python3 _build/bench.py <folder>` (lineups.json plus nflverse `ids.csv`, `ps<year>.csv`, `w<year>.csv`) writes `_build/bench.json`; then `build.py` puts the totals in `data.js` and the weeks in `bench.js`, which the page loads only when a bench page opens. With no `bench.json`, build.py leaves the section out. After new weeks are played, add their games to lineups.json and run both again.
- It prints any team whose best lineup came out below the real one and any player with no known position. Both should be empty or explained.
- **Against the projection** (`#/bench/calls`, Nate, 12/24: "when someone successfully plays a player that's not projected as well as a player they bench"). The old matchup pages keep Yahoo's projections. `calls()` in bench.py compares the lineup that was set with the one projected highest, and pairs each player started instead with the one he kept out. Gaps under a point are left out of the rankings, and so is a benched player who scored exactly zero (he most likely sat out).
- **2022, week 17.** The Bills-Bengals game was never finished. Yahoo's page is blank for Tee Higgins and Ja'Marr Chase, but the official scores include 5.90 and 24.60 for them; `CREDIT` in bench.py puts those back. With that, all 2,720 lineups add up to the official scores.

## The waiver wire, and draft value (Nate, 12/24/2026)
- **`#/waivers`.** "Who makes the most moves… who gains the most points by players that were originally on the waiver wire." `python3 _build/waivers.py <folder>` reads lineups.json, transactions.json (Yahoo's transaction log, private, same Dropbox folder) and nflverse's games.csv, and writes `_build/waivers.json`; build.py folds it in. A pickup is a player a team added and hadn't drafted; only points in the starting lineup count, regular season, kickers and defenses kept apart. The adds it finds match Yahoo's own move counts, except for moves the commissioner entered by hand. Drops the commissioner entered, and Keith's, stay off "The ones who got away".
- **`#/drafts/value`.** Late hits (round 8 on, finished as a starter at his position), value by part of the draft and by position, biggest climbs. Built from three new numbers a pick in draftgrades.json: his rank at the position when taken, where he finished, and his spot in a redraft.
- **Positions.** nflverse's id file has the position a player ended his career at, so four receivers were graded as tight ends or backs for ten picks. `WAS_WR` in draftgrades.py fixes them. It changed one grade: Arjuna 2017, A to B.
- The top menu on a computer has no Home link (the gold 2035 is it): 13 items is all that fits at 1180 pixels.

## When the video won't play (Nate's iPhone, 12/24/2026)
His phone said "The video needs a signal" all day, on wifi, in Chrome and in the app. The cause was never found: the file, its headers and byte ranges are right, and it plays in Safari's engine and in Safari itself on the Mac, with the offline part (sw.js) in charge too. So the player no longer gives up on the first failure. It tries `show/semifinal.mp4`, then `show/semifinal-lite.mp4` (960 by 540, main profile, no B-frames, about 13 MB), then that copy downloaded whole and played from memory, then the same copy from jsDelivr (which serves this repo's main branch, files under 20 MB). Only then does it say so, with Try again, Open it by itself, and a small code: step, then the browser's error number (1 stopped, 2 network, 3 decoding, 4 not accepted), `n` when the browser found no usable source. Ask for a screenshot of that code. A new video needs its own lite copy.
