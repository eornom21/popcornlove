// One Family Place's small front door (Cloudflare Worker "onefamilyplace"; deployed by pasting this file
// into the Worker's dashboard editor). No KV, no secrets. It answers for:
//   onefamilyplace.com, www.onefamilyplace.com   a plain holding page that names no owner
//   onesuitcaseapp.com, www.onesuitcaseapp.com   forwards to https://onesuitcase.app (same path)
//   www.onesuitcase.app                          forwards to https://onesuitcase.app (same path)
//   oneholidayapp.com, onechristmas.app (and their www), www.oneholiday.app   forward to https://oneholiday.app (same path)
// oneholiday.app itself is attached to the Worker "onesuitcase" (worker.js).

const TO_SUITCASE = new Set(['onesuitcaseapp.com', 'www.onesuitcaseapp.com', 'www.onesuitcase.app']);
const TO_HOLIDAY = new Set(['oneholidayapp.com', 'www.oneholidayapp.com', 'onechristmas.app', 'www.onechristmas.app', 'www.oneholiday.app']);

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>One Family Place</title>
<style>
  html, body { margin: 0; height: 100%; }
  body { display: flex; align-items: center; justify-content: center; background: #fbf6ee; color: #2b2a33;
         font: 18px/1.5 Georgia, "Times New Roman", serif; text-align: center; padding: 24px; box-sizing: border-box; }
  h1 { font-size: 2.2em; font-weight: normal; margin: 0 0 .3em; letter-spacing: .01em; }
  p { margin: .4em 0; color: #5b5866; }
  .line { font-style: italic; color: #8a5a2b; }
</style>
</head>
<body>
  <main>
    <h1>One Family Place</h1>
    <p class="line">All together, all in one place.</p>
    <p>Apps made for families. Coming soon.</p>
  </main>
</body>
</html>`;

export default {
  async fetch(req) {
    const url = new URL(req.url), host = url.hostname.toLowerCase();
    if (TO_SUITCASE.has(host)) return Response.redirect('https://onesuitcase.app' + url.pathname + url.search, 301);
    if (TO_HOLIDAY.has(host)) return Response.redirect('https://oneholiday.app' + url.pathname + url.search, 301);
    if (host === 'www.onefamilyplace.com' || url.protocol === 'http:') return Response.redirect('https://onefamilyplace.com' + url.pathname + url.search, 301);
    if (url.pathname !== '/') return Response.redirect('https://onefamilyplace.com/', 302);
    return new Response(req.method === 'HEAD' ? null : PAGE, {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex, nofollow' }
    });
  }
};
