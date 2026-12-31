// Cat's Eye Derby: the public address of the marble racing game.
// This Worker only hands out the game's files. It fetches them from GitHub Pages (popcornlove.net/marbles/),
// so publishing is still a push to main. It keeps nothing and has no store: the public game saves on the visitor's own device.
// It never hands out js/family.js (the family version's words and its link to the family store).
// To change it: paste this file into the Worker's dashboard editor and deploy.
const HOME = 'catseyederby.com', SRC = 'https://popcornlove.net/marbles';
const FRESH = /(\/|\.html|\.js|\.json|\.webmanifest)$/i; // asked for afresh every time; pictures, sounds and fonts are kept ten minutes
const HIDE = /^\/(js\/family\.js|manifest\.webmanifest|_build\/)/i;

export default {
  async fetch(req) {
    const u = new URL(req.url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Not here', { status: 405 });
    if (u.hostname !== HOME || u.protocol === 'http:') return Response.redirect('https://' + HOME + u.pathname + u.search, 301);
    if (/\/_|\.\./.test(u.pathname) || HIDE.test(u.pathname)) return new Response('Not here', { status: 404 });
    if (!/\.[a-z0-9]+$/i.test(u.pathname) && !u.pathname.endsWith('/')) return Response.redirect('https://' + HOME + u.pathname + '/' + u.search, 301);
    const fresh = FRESH.test(u.pathname) && !u.pathname.endsWith('three.module.min.js');
    const up = await fetch(SRC + u.pathname + (fresh ? '?t=' + Date.now() : ''), fresh ? { redirect: 'follow' } : { redirect: 'follow', cf: { cacheTtlByStatus: { '200-299': 600, '400-599': 0 }, cacheEverything: true } });
    if (!up.ok) return new Response(up.status === 404 ? 'Not here' : 'The track is busy. Try again in a minute.', { status: up.status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    const H = new Headers({ 'Cache-Control': fresh ? 'no-cache' : 'public, max-age=600', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    for (const k of ['Content-Type', 'Last-Modified']) { const x = up.headers.get(k); if (x) H.set(k, x); }
    return new Response(req.method === 'HEAD' ? null : up.body, { status: 200, headers: H });
  }
};
