# Trip app: One Suitcase and One Holiday

One app that becomes any trip. A trip leader answers questions, and the group gets an app for that trip with a version for each person: the leaders, the people going, the kids, and family following from home. Started 12/5/2026. The business side (who owns it, the plan, prices, what needs a yes) is in the claude.ai project "AI Businesses", doc `claude/tripapp.md`. This repo is public: keep owners' names, real families and anything private out of it. The sample families (the Calloways, the Winslows) are made up.

## Addresses (always give the full https link)
- Front page: https://popcornlove.net/tripapp/
- The questions: https://popcornlove.net/tripapp/start/
- Sample trip: https://popcornlove.net/tripapp/t/calloway/
- A leader's first draft (lives only on their phone): https://popcornlove.net/tripapp/t/preview/

popcornlove.net is only where it is being built. **The live address is https://onesuitcase.app** (the business is One Suitcase; `BRAND` was changed to it on 12/7, v4, with "from One Family Place. All together, all in one place." in the front page's footer): the service (`worker.js`, below) went live there on 12/6/2026 and hands out these same pages from popcornlove.net. Give strangers only onesuitcase.app addresses.

## Files
Never edit the built files. Edit `_build/src/` and run `python3 tripapp/_build/build.py`.

| Source (`_build/`) | Built into |
|---|---|
| `src/shell.html`, `style.css`, `themes.js`, `core.js`, `sync.js`, `album.js`, `today.js`, `plan.js`, `eat.js`, `fun.js`, `music.js`, `lists.js`, `info.js`, `live.js`, `main.js` | the app page: `t/<sample>/index.html`, `t/preview/index.html`, `app/shell.html` |
| `src/sw.js` | `sw.js` beside each app page |
| `trips/<id>.json` | `t/<id>/trip.json` (a sample trip) |
| `src/start.html` + `themes.js` + `builder.js` | `start/index.html` |
| `src/landing.html`, `privacy.html`, `holiday.html` | `index.html`, `privacy/`, `holiday/` |
| the app files + `holdata.js`, `holiday.js`, `holplay.js`, `deck.js`, `holplay.css`, in One Holiday's words | `app/holiday.html`, `t/gather/`, and a sample whose `kind` is `gather` (`t/winslow/`) |
| `src/start.html` + `gbuild.js` | `gather/index.html` (One Holiday's questions) |
| `make_art.py`, `assets.tsv` | `img/` (see Art) |
| `worker.js` | nothing here: it is the service, Cloudflare Worker `onesuitcase` (paste into the dashboard editor to change it) |
| `edge.js` | nothing here: Cloudflare Worker `onefamilyplace`, the holding page at onefamilyplace.com and the forwarding of onesuitcaseapp.com, www.onesuitcaseapp.com and www.onesuitcase.app to https://onesuitcase.app, and of oneholidayapp.com, onechristmas.app (with www) and www.oneholiday.app to https://oneholiday.app |

`BUILD` in `core.js` is the one version number (now `ta-v6`); build.py stamps it into every `sw.js`. Bump it whenever anything under `src/` or `img/` changes, or phones keep the old files. `BRAND` in build.py is the name shown on the front page and the questions (one place to change it). `python3 tripapp/_build/build.py --check` says whether the built pages match the source.

What each app file holds: `core` (helpers, time, people, sheets, tabs), `sync` (the shared copy, joining, who-is-this-phone), `today`, `plan` (stops, the leader's stop editor, `saveTrip`), `eat` (meals, votes, the leader's meal editor), `fun` (chat, hunt, treats, bingo, kids' pages, peekers, scoreboard, Wrapped), `music` (the trip playlist), `lists` (lists, jobs, the "my list" and "checked off" cards), `info` (house, lists section, people, trip desk, settings), `live` (make-it-live, the leader's first steps, alerts, the people editor), `main` (start-up, taps, offline copy).

## How the app knows which trip
The page carries `BOOT`: `{sample:1}` reads `trip.json` beside it; `{preview:1}` reads the draft in `localStorage['ta.draft']` (with `svc:1` when the service served the page, which switches on "Make it live"); `{live:1,id}` (set by the service) joins with a personal code. Everything a phone saves is under `ta.<trip key>.`. Pictures and fonts are always at `../../img/…` and `../../fonts/…` from the page.

In a sample or a preview there is no service: the "shared" things live on that phone, and a sample starts with pretend entries (`demo` in the trip file) so it feels lived in. The chip at the top right picks who the phone is; "See it on" chips pretend it is another day (`jump`). A sample opens on day 3.

## The trip file (version 1)
`name, short (≤14 letters, the label under the icon), tagline, where, town, geo{lat,lon,us}, dates[start,end], kind (house | hotel | move | gather), hol (xmas, with gather), theme{key, title (a painted title picture), pk[] (peekers), hero}, people[{n, as (shown name), r (lead | crew | kid | home), lvl (early | big, for kids), about (leaders only), ok/okAt/no (a child's parent's answer: the service's own, ignored from a phone)}], home{n, a, in, out, lines, guide}, spots[], music{app (spotify | apple | pandora | amazon | youtube), url}, days[{d, t, sub, art, items[]}], eat[], lists[{id, t, art, per, note, items[]}], hunt[], treats[], bingo[] (24 or more, or none), jokes[[q,a]], info[], demo[], ad, madeWith`.

A stop (`days[].items[]`): `id, at ("4:00 PM"), ic (emoji), tt, sb, li[], map{n,q}, tel, links[[label, https url]], bk (booked), flag (a warning line), star, home (the place is home base), who[] (only these people), for{name: a line just for them}, kid{e: early-reader words, b: big-kid words}, idea (not picked yet: shows a "Find ideas" map search and tells the leader to fill it in), ai (the trip desk suggested the place: double-check it)`.

A meal (`eat[]`): `id, d, meal, at`, then either `in: true, what, crew[]` (cooking at the house) or `opts[{n, area, why, q, tel, links}]` with `n` = how many to show before "View alternatives". People heart the place they want; hearts go by a place's position, so when a leader changes the choices the meal gets a new id and the group votes again.

Rules the code relies on: first names only; a trip always has at least one trip leader and may have several; every name in `who`, `for` and `crew` must be in `people` (build.py checks the samples; the service drops strays, and never lets someone following from home into `who` or `crew`); the street address, door code and wifi are never in the trip file: a leader types them in the app and they are kept as the shared entry `x:home`, which people following from home are never sent.

## The shared copy (what phones share without changing the plan)
`ck:<list>:<line key>[:<who>]` a checkmark · `li:<id>` a line someone added to a list, or who a line is for · `ep:<meal>:<who>` a heart on a place · `st:<who>` where I am · `m:<id>` a chat line · `hu:<item>:<who>` found it · `hs:<id>` a hunt dare · `tr:<i>:<who>` a treat score · `bg:<who>` bingo marks · `pk:<who>` peekers caught (only goes up) · `sg:<id>` a song · `n:<id>` a leader's update `{x, b}` · `x:home` the private details · `al:<dev>` album pings. In a gathering also: `or:<who>:<yyyymmdd>` an ornament · `w:<id>` a wish · `wc:<id>` who is getting it · `nn:<who>` the scanner's finding.

`put()` (sync.js) is the one way to change it: the change shows on that phone at once (`onShared()` redraws; it holds off while someone is typing, and redraws only the chat, the song list or a list's lines so the box being typed in is never replaced), then goes to the service. Lesson from the first live test: `put()` used to redraw only in a sample, so on a live trip a checkbox did not tick until the service answered.

## Who sees what
- lead (one or several; each can do everything a leader can): Change on every stop and meal, Add a stop, Add a meal, Post an update, the private details, the Trip desk, everyone's packing progress, add or remove lists and lines, hand a line to a person, "Checked off" on Today, the people editor, everyone's codes (live).
- crew: the plan with their own lines ("Just for Pop"), votes, lists (adds to group lists and to their own packing list), their own list on Today, hunt, album, chat, songs, the private details.
- kid (always treated as under 13; see Children): taps only, no typing, photos, alerts or AI. The same app, and their own page opens by itself (`kzOpen`): the day in their words, big type for early readers, Read it to me (the phone's own voice). A stop with a `who` list shows only to the kids on it.
- home: the plan, the album (looking), the chat, bingo, songs, and dares for the photo hunt. Lists are read-only. No votes, no directions, no private details, no photos added.

## Lists and jobs (12/5, at the owner's request: "leaders can assign things to people… notifications go both ways")
A list is either one for the group (groceries, "Who's doing what", what to book) or a copy for each person (`per`: packing). It starts with the lines in the trip file. A checkmark is kept under a key made from the line's words (`liKey()`, an 8-character sum; build.py's `li_key()` makes the same one), so removing or reordering lines never moves anyone's checkmarks. A sample's pretend entries may still name lines by place (`ck:pack:3:Jo`, `li:jobs#0`): build.py turns them into keys.

Anyone on the trip adds a line to a group list or to their own packing list (`li:<id>` = `{l, x, b, to}`). A trip leader can give any line to one person: a starter line by writing an entry under the line's own key (`li:<line key>`), an added line by setting its `to`. What is given to you shows in "<Name>'s list" at the top of Today (`myListHtml`), tagged New until the app is next opened, with your cooking nights and, before the trip, your packing progress. When you check it off, each trip leader's Today shows "Checked off" until they tap Got it (`doneCardHtml`; what a leader has acknowledged is kept on their phone as `ack`). A phone that is open says so in a message when either arrives (`liNotice`). A leader also adds a list (group or per person), removes a starter line ("Change this list") or a whole list (two taps).

On the service: someone who is not a leader can only make a line for nobody or for themselves and cannot re-give one; a line can only be given to someone on the trip (never someone at home); the person it was given to cannot change or delete it. 600 added lines a trip.

## The meal plan
The Eat tab is the meal plan. Leaders have Change on every meal and "Add a meal": a night in (what is cooking, and who cooks: any grown-up or big kid) or out (places, one a line, to vote on). Cooks see "You're cooking …" on their own list. "Tell everyone it changed" posts an update, as for stops.

## The trip playlist (12/5)
Under Fun. Anyone, family at home included, adds a song (`sg:<id>` = `{x, b, in}`); it waits for a trip leader, who taps Find it (a search link in the group's app), adds it to the real playlist there, and taps "I added it". The leader picks the app and pastes the playlist's share link (`T.music`; only links on those five apps' own hosts are kept), and everyone gets a Play button. Why a leader adds by hand: checked 12/5/2026, Spotify caps a small outside app at five users and gives wider access only to large partners, Amazon Music's web API is invite-only, Pandora has none, and Apple Music's needs a paid developer membership and each listener's sign-in. So no automatic adding on v1.

## The questions and the first draft
`start/` asks twelve things one at a time (the music app is one) and keeps the answers in `localStorage['ta.answers']`. `builder.js` (`buildTrip(answers)`; the place is `dest`) turns them into a whole trip file on the phone: arrival and going-home days, must-dos placed on their day ("Whale watch Tue 2pm"), ideas for what the group likes (an idea has a map search, never an invented place), dinner crews for a house trip or places to vote on for a hotel trip, packing, groceries, "Who's doing what" and other lists, a photo hunt, treats, bingo and jokes for the kind of trip, with the group's names worked in. Several people can be trip leaders ("Trip leader too"). Nothing leaves the phone. The builder never makes up facts about real places; real picks come from the leader or the trip desk.

A draft can be texted: the link carries the answers (`start/#a=…`), and the other phone builds the same draft. Changes made by hand in a draft stay on the phone that made them.

## Children, and how a trip ends (12/7, v5)
Anyone marked as a kid is treated as under 13 (anyone 13 or older is a regular person). Their code opens nothing until a parent or guardian says OK: the maker of the trip ticks a box for their own children at Make it live (`agreeHtml`), and any other grown-up does it from the card on Today or under Info, Who's coming (`kidCardHtml`, `kidRowsHtml`; `POST /t/<id>/kid`). Until then the child's phone says to go ask (`KID_WAIT`) and is sent nothing. The person who said OK, or a leader, can take it back, which closes the version and clears what it saved. A child's phone saves only taps (`KID_MAY` in worker.js; `canType()` hides the boxes in the app): never a chat line, a photo, a song, an alert, or the desk. The service enforces all of it. Making a trip needs `agree: true` ("I'm 18 or older, and everyone under 13 is marked as a kid").

A trip deletes itself `KEEP_DAYS` (56, eight weeks) after its last day: plan, chat, photos, codes (`over`, `purge`, `cleanUp`; the Worker needs a daily Cron Trigger, and an opened trip that is past its day is also put away on the spot). KV keeps `end:<id>` while a trip is waiting to go and `gone:<id>` after, so an old link says "put away" and that phone clears its own copy (`tripOver`). The sweep runs a second time at least an hour later, because a late save could bring an entry back. A leader can delete sooner by typing the trip's name (Info, Settings). After the last day Today offers "Save all photos". If `KEEP_DAYS` changes, change it in worker.js, core.js and the words in privacy.html and `kidDoes()`.

Before strangers can use it (a lawyer has not read any of this): the children's privacy rule (16 CFR 312) wants the operator's name, address, phone and email on the privacy page, and a tapped box is not one of its listed ways to get a parent's consent; a card payment is. So tie the OK to the checkout. Friends' trial families only until then.

## One Holiday (12/7, v5): a family's Christmas as a kind of trip
A trip with `kind: 'gather'` and `hol: 'xmas'`. Same engine, same service; its page (`app/holiday.html`) adds `holiday.js` and `holdata.js` and is put in a host's words by `hol_words()` in build.py (trip leader becomes host, on the trip becomes coming, following from home becomes can't be there). In shared code ask `GA()`. After adding any sentence with "trip" in it, run `t07`, which fails if a gathering's screens say "trip". It adds: the family tree (one ornament a person a day, the star from Dec 24), wish lists with secret claims (the service never sends `wc:` to the person whose list it is, and sends children no wish lists), Who's bringing what ("I've got it"; works on any shared list, trips too), Naughty or Nice (a child is always nice), Where's Santa, party cards, falling snow. v6 (12/7, at the owner's request) added, in `holplay.js`, `deck.js` and `holplay.css` (holiday page only): **snowball fights** (`sb:<from>:<to>` and `sv:<to>:<from>` counts that only go up, `sd:<from>:<yyyymmdd>` for today's column; five a phone, one new every three minutes; it lands the next time the target is on a plain page or a kid's page, never over a form or a game; the service nudges the target's phone at most once every ten minutes), **the note board** (`mb:<id>`, signed by the service, newest 150 kept; a child pins one of `NB_KID`'s ready-made notes by number, so only ever add to the end of that list), **Deck the Wall** (each phone keeps its own wall; saves to the album for whoever may add photos, so never for a child), and **the cottage** (the header starts unlit; `scFit()` must match `.top .scene`'s `object-position`: 62% on Today, 12% elsewhere). From 760 px wide a gathering's header is capped at 760 px so the whole cottage shows. A name with a space ("Aunt Jo") is fine in these keys. Made for strangers from the owner's own family app; left out: the word game, the rankings, the fist bump, Santa's map, the recorded voice. Peekers here are our own reindeer (brown nose), snowman (knit bobble hat) and elf: never Rudolph, Frosty or the shelf elf. Questions at `/gather/`, front page `/holiday/` (also what oneholiday.app opens), sample `/t/winslow/`. Nothing in it is dated to one Christmas except the sample.

"Make one for your trip" (or "for your family") is at the bottom of Today and Info for everyone but children (`makeOneHtml`).

## The service (`worker.js`): LIVE at https://onesuitcase.app since 12/6/2026
Deployed 12/6 about 1:00 PM Pacific: Cloudflare Worker `onesuitcase` (version `2954815e`, pasted from commit `6667d71`), KV namespace `onesuitcase` (id `650d594bf43a42148936a260aec71a79`) bound as `KV`, custom domain onesuitcase.app; its workers.dev and preview addresses are switched off (the workers.dev name carries the account owner's name). Checked live: `/api/hello` answers `{ok:1, desk:false, open:false}`, the front page, questions, sample and preview load, http goes to https, the pages carry no owner's name or popcornlove.net, and making a trip answers `off` until the owner sets `PILOT_KEY`. Both secrets were set by the owner on 12/7 about 12:05 PM Pacific (`PILOT_KEY`, and `ANTHROPIC_API_KEY`: a key named onesuitcase in the owner's Anthropic account, workspace "One Suitcase" capped at $20 a month, expiring May 31, 2027); `/api/hello` now answers `desk:true, open:true`, and a wrong early-access key is refused. Claude never sees or types either. The dashboard editor flags two TypeScript notes on the key-pair lines (`privateKey`, `publicKey`); they are harmless.

v5 went live 12/7 about 2:10 PM Pacific: `onesuitcase` version `4d95bffc` and `onefamilyplace` version `2c298bb4` (read off the dashboard), both pasted from commit `548f4de`; a Cron Trigger (`17 10 * * *`, once a day) cleans up ended trips; oneholiday.app is attached to `onesuitcase` (it opens One Holiday's front page, and a gathering made there lives there); oneholidayapp.com, onechristmas.app and www.oneholiday.app forward to it through `edge.js`. Checked live the same hour.
A Cloudflare Worker with one KV namespace. It gives each trip a private address (`/t/<10 letters and digits>/`), a code for each person (8 characters, no 0, O, 1 or I, shown as `ABCD-EFGH`), keeps the plan and the shared copy, and hands out the app's own files from the publishing site (`SITE`), so a live trip has one address. Read the file's header first. In short:

- `POST /api/trips {key, trip, agree, kidsOk}` makes a trip (only with the early-access key, secret `PILOT_KEY`, until there is a checkout) and returns its address and the first leader's code. A draft opened on the service shows "Make it live" (`live.js`).
- A trip's link is `…/t/<id>/#CODE`. The app joins with the code and takes it out of the address bar. Without a code a trip gives only its name and look (`/public`).
- `/t/<id>/join | trip | sync | save | codes | kid | end | desk | album/… | push/…`, all POST with the code in the body, never in the address.
- The shared copy uses the earlier family app's change-only design: a phone sends what it changed and how long ago, the service keeps the time, returns what is new plus a count and sum, and a phone re-sends for 90 seconds. `rule()` says who may save what; `view()` never sends `x:` entries to someone at home.
- `save` (leaders only) rebuilds the whole trip file field by field (`cleanTrip`): known fields, plain text, capped sizes, https links, names that are on the trip. It carries the plan number the change was made on (`base`); if the plan has moved on, the save is refused with 409 and the latest plan, the phone says "Someone else changed the plan a moment ago… Make your change again", and nothing is written over. People keep their codes across saves; a new person gets one; a removed person's stops working; whoever saves must still be a leader.
- The trip desk (`desk`): the leader types what they want; the model (Anthropic API, secret `ANTHROPIC_API_KEY`, model in `MODEL`) answers with small named changes; the service checks each one, applies them to a copy and returns "what would change"; nothing is saved until the leader taps Use these changes. The model never supplies a link or phone number; a place it suggests is marked `ai`. `plan: true` asks it to turn every idea into a real place. 30 questions a day a trip. Without the key the app says the desk is not switched on.
- Alerts: a phone that turns them on gives its browser push address. When a leader posts an update or saves the plan with a note (everyone), gives someone a line (that person), or someone checks off a line that was given to them (the leaders; one nudge per person per two minutes), the service keeps that phone's message beside its push address and sends an empty signed nudge (VAPID, made with WebCrypto). The app's keeper (`sw.js`, `push`) then asks `push/latest`, showing only its own push address, and shows the words. No words from a trip go through Apple's or Google's push services.
- A content rule (CSP) is set on live pages. The app is one page of inline script, so `'unsafe-inline'` stays; `eval` is refused (which is why the live test polls with `evaluate` and never uses `wait_for_function`).

To deploy (owner's go needed; secrets are pasted by the owner): create the Worker and a KV namespace bound as `KV`; set `PILOT_KEY`; optionally `ANTHROPIC_API_KEY`; route a domain to it (the default workers.dev address carries the account owner's name: never hand that to a stranger). Add a daily Cron Trigger (it deletes ended trips). Not built yet: a checkout, and an App Store wrapper.

iPhone note: an app added to the Home Screen starts with nothing saved, so it asks for the person's code once. The install card in Safari shows the code, and the texted message carries it in words.

## Art
All made in Higgsfield (model `gpt_image_2_6`): twelve trip-type paintings (2k, 3:2), tiles and characters with a see-through background (1k, with earlier tiles as references). To add one: generate it, add `name<TAB>url` to `_build/assets.tsv`, push; the `Trip app assets` workflow downloads it to the scratch branch `tripapp-assets-tmp` (never main). Then `git fetch origin tripapp-assets-tmp && git archive FETCH_HEAD tripapp/_assets_tmp | tar -x -C /tmp/ta` and `python3 tripapp/_build/make_art.py /tmp/ta/tripapp/_assets_tmp`. Names: `th-<key>` a theme painting, `t-<name>` a tile, `pk-<name>` a peeker (leans in from the bottom edge, so keep its flat bottom), `mascot-case` the suitcase, `<trip>-title` / `<trip>-icon` a sample's painted title and icon. A new tile also goes in `swWarm()`'s list in main.js so it is kept for offline.

The suitcase, the crab in the bucket hat and the gull in the bandana are our own characters. Never make a peeker that is someone else's character. No real brands or vehicles you can name in a painting (the desert scene was redone for that).

## Rules learned on the earlier apps and on this one
- A tap opens things: a day's stops are short rows; sections on Fun and Info are folds and one open closes the others (`fold()`, `FOLD`). To jump to a section use `secGo(tab, id)`.
- Everything tappable is 44 points or more (small chips and bingo squares aside); `t01` and `t05` count them.
- Give every class a feature prefix (`pl-`, `et-`, `hu-`, `ch-`, `kz-`, `al-`, `mu-`, `li-`, `pp-`) and grep before using a new name.
- Anything typed by a person is escaped (`esc`) before it goes on the page; links are https only (`safeUrl`).
- `sw.js`: a new version waits for the page's "go" (never takes over mid-load); nothing is kept until the whole file has arrived; pictures that fail are asked for again (`?r=`), up to four times; once in charge the page sends "warm" with every picture and font the trip uses, so the whole trip opens with no signal (`t03`).
- Give an app's address as a full `https://` link to the page it is added from.
- A layer that can sit under a sheet must be below it: the "This trip is private" screen was above the join sheet and swallowed its Join button until the live test caught it (`.boot` is now below `.sheet`).
- Git: other threads push to this repo all day. Commit, then `git fetch -q --depth=50 origin main && git -c rebase.autoStash=true rebase -q origin/main && git -c push.negotiate=true push -q origin HEAD:main`. Never chain source edits after git steps in one command.

## Tests (all write under /tmp/ta-tests; nothing touches the internet or anything deployed)
- `node tests/test_builder.js`: the draft builder against ordinary, odd and hostile answers (about 16,180 checks). `node tests/test_gather.js`: the same for One Holiday (12,498).
- `node test_worker.mjs`: the service under Node with a stand-in KV (`tests/fakekv.mjs`) and stand-ins for the publishing site, the model and the push services (300 checks, children's rules, endings and gatherings among them: codes, the trip file, who may save what, the shared copy, making a trip, joining, two leaders, people coming and going, the album, the trip desk, alerts and their signature, lists and jobs).
- `python3 tests/t01_sample.py`: the sample used as five different people (80).
- `python3 tests/t02_start.py`: the questions end to end, the draft, changing an idea, texting the draft to a second phone (34).
- `python3 tests/t03_offline.py`: the trip opens with no signal (21).
- `python3 tests/t04_live.py`: a live trip on this computer: `tests/serve.mjs` runs the real `worker.js` with a pretend model, and five phones (two leaders, someone on the trip, a kid, a grandparent at home, plus a stranger) make a draft live, join by link and by typed code, and see each other's changes: updates, private details, lists, a job given and checked off, chat, a dare, songs, a plan change, two leaders colliding, the album, the trip desk, the meal plan, people added and removed, no signal, leaving (69).
- `python3 tests/t05_lists.py`: lists, jobs and the meal plan in the sample (46).
- `python3 tests/t06_kids.py`: a parent's OK, what a child's phone can't do, taking it back, deleting a trip (23).
- `python3 tests/t07_holiday.py`: One Holiday's questions, then a live gathering: the tree, wish-list secrets, who's bringing what, snowballs, the note board, the wall, the cottage (88).
- `python3 tests/t00_tour.py`: screenshots of everything, as contact sheets, to look at.

Not possible here: a real iPhone, and real push delivery. Nothing has been tried on a phone yet (Read it to me, Add to Home Screen, the calendar file, photo picking, the music apps' search links, alerts).

## Real places in the sample
Every claim about a real place in `trips/calloway.json` was checked on 12/5/2026 (Sam & Omie's opened 1937 for fishermen's breakfasts; the Jolly Roger's building began as a gas station; Miller's since 1978; American Pie's pizza and homemade ice cream; the Brewing Station's wind turbine and backyard; Bodie Island Lighthouse's 219 steps and same-day tickets from 7 AM; the Wright brothers' first flight, 12 seconds, December 17, 1903). Check any place you add, and say nothing about hours or prices.
