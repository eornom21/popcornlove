# Tests for the Monroe Holidays app

These came out of the two reviews of Dec 4–5, 2026 (a code reviewer and a designer). They were written to find
problems, so several of them still report open ones: read what a test prints, not only whether it exited cleanly.
The open findings and the plan for them are in the Home & Family project doc
`claude/holiday-app-review-and-fix-plan.md`.

Nothing here is published (the folder starts with `_`) and nothing here holds the family code: the tests use a
made-up code and a stand-in for the family store.

## Running them

Needs python3 with Playwright (chromium installed) and node.

    ./run_all.sh            # everything, against this copy of the app; about 25 minutes
    python3 t22_three_idle_devices.py     # one test

Scratch files, screenshots and results go under `$MH_OUT` (default `/tmp/mh-tests`), never into the repo.
`MH_ROOT=/path/to/another/monroe-holidays` tests a different copy (for example a checkout of an older commit).

Run the build first (`python3 ../build.py`): the tests load `index.html`, not the files in `src/`.

## What is what

| Files | What they check |
|---|---|
| `harness.py` | Serves the app locally, stands in for the family store, sets up a pretend phone |
| `worker_server.mjs`, `t12_worker_probes.mjs`, `t19_kv_rate.py` | Run the real `worker.js` under node with a store that counts saves and enforces one save a second |
| `t01`, `t01b` | Text and links from the shared copy that could run as script |
| `t02`, `t18` | Phones whose clocks are fast or slow |
| `t03` | Two people claiming the same present |
| `t04`, `t04c`, `t20`, `t21`, `t21b`, `t22` | Snowball counts across several devices. **`t21`, `t21b` and `t22` must show no saves once the devices have settled** (the v19 fix) |
| `t05`, `t06` | How many saves a day the app makes, and how the shared copy grows by Christmas |
| `t07`, `t13`, `t13b` | The offline copy, updates, and a host that is behind |
| `t08`, `t14`, `t16` | Speed, memory, drawing cost |
| `t09a`–`t09d`, `t15` | Snow button, cottage hot spots, splat, photos, lists, scanner |
| `t10`, `t11`, `t17` | Screen readers, keyboard, reduced motion, axe-core rules |
| `t23`, `t24` | A phone on an old version receiving the current one; pictures whose first try is cut off |
| `t25` | The sharing rules of v21 against the real `worker.js`: claims, the owner's device, clocks, a refused save, Disconnect |
| `t26` | Round 3 (v23): the slim header, Lists and its floating Add button, the Games shelves and scoreboard, drawn icons, focus and Escape, the tree without touch, large text. Prints `RESULT: ok` |
| `t27` | The kids' Home (v27): who gets it, its words, and the read-aloud recordings (a file for every recorded line, words still matching, play and stop, the fallback to the phone's own voice). Prints `RESULT: ok` |
| `t28` | Fondue night (v31): the button on the schedule row and the kids' card, the three pots, and ideas going from phone to phone through the real worker.js (add, a repeat, taking one off). Also where the lights tour sits. Prints `RESULT: ok` |
| `t29` | The snow settles on top of the tab bar even when the bar grows after startup with no resize (an iPhone's home-bar space arriving late), and so does what sits just above the bar. Prints `RESULT: ok` |
| `t30` | Peeker catches after the app is added again (they add to the shared count), a fresh start for someone's count (`z:pk:`), a phone coming from the old way, and a phone handed to someone else. Prints `RESULT: ok` |
| `t31` | Deck the Wall on an iPad: the wall fits again after turning and when the edit bar opens, zoom and look-around, a new decoration lands in view, and Finish with words painted on the saved picture, then Start a new wall. Prints `RESULT: ok` |
| `t32` | Notes (v39): a note from one phone reaches another through the real worker.js, the new-notes dot, who may take a note down (and Undo), markup typed into a note, long notes fitting their paper, new notes spreading over the board, Charlie, a phone that is not connected, and Deck the Wall's Furniture group |
| `t33` | Daily and all-time boards for peekers and snowballs (v40), through the real worker.js; peekers duck fast and a tap after they duck does not count |
| `../test_push.mjs` | Notifications (v43): the Worker's key, subscriptions, who is told about snowballs, notes and photos, reminders' times in California, and every message decrypted and its signature checked |
| `rebuild_check.py` | That `build.py` output matches the committed `index.html` |
| `design/` | The designer's measuring scripts: tap-target sizes (`audit_targets.py`), type sizes, corner radii and colours in use (`audit_css.py`), contrast (`contrast.py`), and screenshots of every screen at phone and iPad sizes (`cap_*.py`) |

`../test_worker.mjs` (one folder up) is the Worker's own test and must pass before any Worker deploy.
