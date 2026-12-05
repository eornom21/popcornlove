# Trip app (working name "Your Trip App")

One app that becomes any trip. A trip leader answers questions, and the group gets an app for that trip with a version for each person: the leader, the people going, the kids, and family following from home. Started 12/5/2026. The business side (who owns it, the plan, prices, what needs a yes) is in the claude.ai project "AI Businesses", doc `claude/tripapp.md`. This repo is public: keep owners' names, real families and anything private out of it. The sample family (the Calloways) is made up.

## Addresses (always give the full https link)
- Front page: https://popcornlove.net/tripapp/
- The questions: https://popcornlove.net/tripapp/start/
- Sample trip: https://popcornlove.net/tripapp/t/calloway/
- A leader's first draft (lives only on their phone): https://popcornlove.net/tripapp/t/preview/

popcornlove.net is only where it is being built. The real thing needs its own domain and the service below; see the project doc.

## Files
Never edit the built files. Edit `_build/src/` and run `python3 tripapp/_build/build.py`.

| Source (`_build/`) | Built into |
|---|---|
| `src/shell.html`, `style.css`, `themes.js`, `core.js`, `sync.js`, `album.js`, `today.js`, `plan.js`, `eat.js`, `fun.js`, `info.js`, `main.js` | the app page: `t/<sample>/index.html`, `t/preview/index.html`, `app/shell.html` |
| `src/sw.js` | `sw.js` beside each app page |
| `trips/<id>.json` | `t/<id>/trip.json` (a sample trip) |
| `src/start.html` + `themes.js` + `builder.js` | `start/index.html` |
| `src/landing.html` | `index.html` |
| `make_art.py`, `assets.tsv` | `img/` (see Art) |

`BUILD` in `core.js` is the one version number; build.py stamps it into every `sw.js`. Bump it whenever anything under `src/` or `img/` changes, or phones keep the old files. `BRAND` in build.py is the name shown on the front page and the questions (one place to change it). `python3 tripapp/_build/build.py --check` says whether the built pages match the source.

## How the app knows which trip
The page carries `BOOT`: `{sample:1}` reads `trip.json` beside it; `{preview:1}` reads the draft in `localStorage['ta.draft']`; `{live:1,id}` (set by the service) joins with a personal code. Everything a phone saves is under `ta.<trip key>.`. Pictures and fonts are always at `../../img/…` and `../../fonts/…` from the page.

In a sample or a preview there is no service: the "shared" things (checkmarks, votes, chat, hunt, where-is-everybody, updates) live on that phone, and a sample starts with pretend entries (`demo` in the trip file) so it feels lived in. The chip at the top right picks who the phone is; "See it on" chips pretend it is another day (`jump`). A sample opens on day 3.

## The trip file (version 1)
`name, short (≤14 letters, the label under the icon), tagline, where, town, geo{lat,lon,us}, dates[start,end], kind (house | hotel | move), theme{key, title (a painted title picture), pk[] (peekers), hero}, people[{n, as (shown name), r (lead | crew | kid | home), lvl (early | big, for kids), about}], home{n, a, in, out, lines, guide}, spots[], days[{d, t, sub, art, items[]}], eat[], lists[], hunt[], treats[], bingo[] (24 or more, or none), jokes[[q,a]], info[], demo[], ad, madeWith`.

A stop (`days[].items[]`): `id, at ("4:00 PM"), ic (emoji), tt, sb, li[], map{n,q}, tel, links[[label, https url]], bk (booked), flag (a warning line), star, home (the place is home base), who[] (only these people), for{name: a line just for them}, kid{e: early-reader words, b: big-kid words}, idea (not picked yet: shows a "Find ideas" map search and tells the leader to fill it in)`.

A meal (`eat[]`): `id, d, meal, at`, then either `in: true, what, crew[]` (cooking at the house) or `opts[{n, area, why, q, tel, links}]` with `n` = how many to show before "View alternatives". People heart the place they want.

Rules the code relies on: first names only; every name in `who`, `for` and `crew` must be in `people` (build.py checks the samples); the street address, door code and wifi are never in the trip file: the leader types them in the app and they are kept as the shared entry `x:home`, which people following from home are never shown.

## Who sees what
- lead: everything, plus Change on every stop, Add a stop, Post an update, the private details, the Trip desk, everyone's packing progress.
- crew: the plan with their own lines ("Just for Pop"), votes, lists, hunt, album, chat, the private details.
- kid: the same app, and their own page opens by itself (`kzOpen`): the day in their words, big type for early readers, Read it to me (the phone's own voice). A stop with a `who` list shows only to the kids on it.
- home: the plan, the album, the chat, bingo, and they can add dares to the photo hunt. No votes, no directions, no private details.

## The questions and the first draft
`start/` asks eleven things one at a time and keeps the answers in `localStorage['ta.answers']`. `builder.js` (`buildTrip(answers)`) turns them into a whole trip file on the phone: arrival and going-home days, must-dos placed on their day ("Whale watch Tue 2pm"), ideas for what the group likes (an idea has a map search, never an invented place), dinner crews for a house trip or places to vote on for a hotel trip, packing and other lists, a photo hunt, treats, bingo and jokes for the kind of trip, with the group's names worked in. Nothing leaves the phone. The builder never makes up facts about real places; real picks come from the leader or, later, the planner in the service.

A draft can be texted: the link carries the answers (`start/#a=…`), and the other phone builds the same draft. Changes made by hand in a draft stay on the phone that made them.

## Art
All made in Higgsfield (model `gpt_image_2_6`): twelve trip-type paintings (2k, 3:2), tiles and characters with a see-through background (1k). To add one: generate it, add `name<TAB>url` to `_build/assets.tsv`, push; the `Trip app assets` workflow downloads it to the scratch branch `tripapp-assets-tmp` (never main). Then `git fetch origin tripapp-assets-tmp && git archive FETCH_HEAD tripapp/_assets_tmp | tar -x -C /tmp/ta` and `python3 tripapp/_build/make_art.py /tmp/ta/tripapp/_assets_tmp`. Names: `th-<key>` a theme painting, `t-<name>` a tile, `pk-<name>` a peeker (leans in from the bottom edge, so keep its flat bottom), `mascot-case` the suitcase, `<trip>-title` / `<trip>-icon` a sample's painted title and icon.

The suitcase, the crab in the bucket hat and the gull in the bandana are our own characters. Never make a peeker that is someone else's character. No real brands or vehicles you can name in a painting (the desert scene was redone for that).

## Rules learned on the earlier apps (kept here)
- A tap opens things: a day's stops are short rows; sections on Fun and Info are folds and one open closes the others (`fold()`, `FOLD`). To jump to a section use `secGo(tab, id)`.
- Everything tappable is 44 points or more (small chips and bingo squares aside); `t01` counts them.
- Give every class a feature prefix (`pl-`, `et-`, `hu-`, `ch-`, `kz-`, `al-`) and grep before using a new name.
- Anything typed by a person is escaped (`esc`) before it goes on the page; links are https only (`safeUrl`).
- `sw.js`: a new version waits for the page's "go" (never takes over mid-load); nothing is kept until the whole file has arrived; pictures that fail are asked for again (`?r=`), up to four times; once in charge the page sends "warm" with every picture and font the trip uses, so the whole trip opens with no signal (`t03`).
- Give an app's address as a full `https://` link to the page it is added from.

## Tests (`_build/tests/`, all write under /tmp/ta-tests)
- `node tests/test_builder.js`: the draft builder against ordinary, odd and hostile answers.
- `python3 tests/t01_sample.py`: the sample used as five different people (votes, hunt, chat, lists, the leader's changes, the album, kids' pages, someone at home, before and after the trip, tap sizes).
- `python3 tests/t02_start.py`: the questions end to end, the draft that comes out, changing an idea, texting the draft to a second phone.
- `python3 tests/t03_offline.py`: the trip opens with no signal.
- `python3 tests/t00_tour.py`: screenshots of everything, as contact sheets, to look at.
Not possible here: a real iPhone. Nothing has been tried on one yet (Read it to me, Add to Home Screen, the calendar file, photo picking).

## Real places in the sample
Every claim about a real place in `trips/calloway.json` was checked on 12/5/2026 (Sam & Omie's opened 1937 for fishermen's breakfasts; the Jolly Roger's building began as a gas station; Miller's since 1978; American Pie's pizza and homemade ice cream; the Brewing Station's wind turbine and backyard; Bodie Island Lighthouse's 219 steps and same-day tickets from 7 AM; the Wright brothers' first flight, 12 seconds, December 17, 1903). Check any place you add, and say nothing about hours or prices.
