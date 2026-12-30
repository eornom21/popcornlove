# How a section gets its photograph

These ran from `/home/claude/mr/scripts`, with `/home/claude/mr/site` a copy of `marble-run/`, plus folders `geo guide raw proc out race vid new v5`. Make those folders (or fix the paths) before running anything.

1. `geo.mjs <board.js> <pack> geo/<name>.json` writes a section's shapes; `guide.py geo/<name>.json guide/<name>.png 9:16` draws them flat from overhead. `allguides.sh` does all of them.
2. The workspace cannot upload to Higgsfield. `push.sh guide/*.png` puts the drawings on a scratch branch; give Higgsfield `https://raw.githubusercontent.com/eornom21/popcornlove/<commit>/<name>.png` with media_import_url and keep the media_id.
3. `reqs.py guide/req.json name=media_id ...` writes the requests (prompts in `prompts.py`; gpt_image_2_6, 2k, high, 2 credits each). Push that file too, curl it into the Higgsfield sandbox, and call generate_image_batch with `{"ref": "sandbox:~/mr/req.json#/requests"}`.
4. Save the jobs_wait answer to a file, `geturls.py <file> name,name,... > urls.tsv`, then `fetch.sh urls.tsv raw` (it runs the repo's `mb-assets.yml` workflow on the scratch branch `ar-fetch-tmp`).
5. `process.py proc` lines up, colours, shades and crops; `web.py` saves webp into `img/s/`. (`process.py` leaves `is10` out unless it is named: `process.py proc is10`.)
6. Check: `stall.mjs` (jams), `fin.mjs` and `order.mjs` (the finish), `race.py` (a real race at phone size), `ui.py` (every screen), `shots.py` and `pairs.py` (beside the video's frames).

There is no rsync here: copy the site into the repo with tar and look at `git status` before pushing. After a push, wait for the pages build, then check the live page in Chrome on the Home Mac (this workspace cannot open popcornlove.net).

## The loose pieces (Build your own) and the small pictures

- `sheet.py own-pine pine 3` and `sheet.py own-paint paint 3` write `geo/own-*.json`: three copies of every loose piece on one sheet, and where each sits (`items`: paste that into `OWN_AT` in game.js). `guide.py geo/own-pine.json guide/own-pine.png 9:16` draws it (no rails for a name starting `own`); the prompts are in `prompts.py`. `own_process.py own-pine` lines the photo up and saves `proc/own-pine.png`; the recolouring of the red sheet into the other seven paints is the snippet in the 12/30 thread (keep luminance, swap the colour, add back the gloss).
- `img/ui/thumbs.webp` is every `img/s/*.webp` at 96 px wide, stacked in name order, then `ow` (a crop of the pine sheet); `THUMBS` in game.js is `{name: [top, height]}` for it. Remake both together after adding or changing any section photo.
- `ui2.py <out> phone|pc|all` walks every screen; `sheet4.py out.jpg a.png b.png ...` puts pictures side by side.
