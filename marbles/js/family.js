// The family face of the game. Only popcornlove.net/marbles/ loads this file; the public site (catseyederby.com) never asks for it
// and its Worker refuses to hand it out. Everything that names the family, and the family code screen, lives here and not in
// game.js or index.html. The code itself is checked by the Monroe Xmas service; nothing secret is in this file.
window.__mbFam = {
  name: 'Aggie Run', api: 'https://monroe-holidays.natemonroe21.workers.dev/sync',
  kitchen: "Uncle John's Counter", stand: 'THE ALMA & GRAND STAND',
  turns: ["Amy's Hairpin", "Charlie's Chicane", "Vivi's Vortex", "Abby's Bend", "Will's Drop", "Mary's Sweep", "Carole's Corner"],
  signs: [['MONROE ORCHARDS', 'Cherries \u00b7 Almonds \u00b7 Formerly Walnuts', '#fdf6e3', '#9b1b30'], ['fergusonrecipes.com', 'Recipes, Plain & Simple', '#fff8ea', '#1d5c3a'], ['UNDER PROTEST', 'Everything. Always.  \u2014 Uncle Dave', '#fff', '#c8201a'],
    ['2035', 'The league plays on', '#10203f', '#ffd21c'], ['GO HUSKIES!', "Uncle Dave's Husky Treats", '#141414', '#f2b81c'], ['HUSL', 'Play soccer. Then race marbles.', '#0f5132', '#fff'], ["UNCLE JOHN'S KITCHEN", 'Something smells good', '#3a2a55', '#ffe9b0'], ['ANN & CARL', 'Alma & Grand to the kids', '#fdf6e3', '#3a2a18']],
  ghost: 'Uncle John', ghostSay: "Uncle John's ghost carries ", ghostHow: "Uncle John's ghost", protestHow: ', Uncle Dave style',
  cups: ['The Monroe Cup', 'The Ferguson Cup'], cupTro: 'Monroe Cup', cupTroHow: 'Win the Monroe Cup',
  under: 'All results under protest.  \u2014 Uncle Dave',
  people: ['Nate', 'Courtenay', 'Will', 'Abby', 'Charlie', 'Vivi', 'Amy', 'Grandma', 'Uncle Dave', 'Taylor', 'Miguel', 'Arcelia'],
  // called once the page's own HTML is there: puts the family's words back and builds the code screen
  dom() {
    const $ = id => document.getElementById(id), F = this, set = (id, t) => { const e = $(id); if (e) e.textContent = t; };
    document.title = F.name; const mt = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (mt) mt.content = F.name;
    const mf = document.querySelector('link[rel="manifest"]'); if (mf) mf.href = 'manifest.webmanifest';
    const h = document.querySelector('#title h1'); if (h) h.innerHTML = 'Aggie<br>Run';
    set('tby', 'Dreamed up by Uncle Dave'); set('bcup', 'Monroe Cup'); set('brec', 'Family records'); set('rech', 'Family records'); set('rech2', 'The family table'); set('pounder', F.under);
    set('cupnote', 'Three races. 10 points for a win, then 7, 5, 3, 2, 1. The Monroe Cup is the first three courses, the Ferguson Cup the other three.');
    const g = $('gate'); if (!g) return;
    g.innerHTML = '<form class="panel" id="gform"><h1>Aggie<br>Run</h1><p><b>Family only.</b> Type the family code, the same one as Monroe Xmas.</p>' +
      '<input id="gcode" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Family code" aria-label="Family code">' +
      '<button class="btn" id="ggo" type="submit">Let me in</button><p id="gmsg" role="status"></p></form>' +
      '<div class="panel" id="gwho" hidden><h2>Who\u2019s playing?</h2><p>So the family can challenge you to a race.</p><div id="gnames"></div></div>';
    const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem('mb.' + k) || ''; localStorage.setItem('mb.' + k, v); } catch (e) { return ''; } };
    const askWho = () => { $('gform').hidden = true; $('gwho').hidden = false; $('gnames').innerHTML = F.people.map(p => '<button class="chipb" data-n="' + p + '">' + p + '</button>').join(''); };
    if (ls('code') && !ls('who')) askWho();
    $('gnames').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (!b) return; ls('who', b.dataset.n); if (!ls('dev')) ls('dev', 'mb' + Math.random().toString(36).slice(2, 12)); location.reload(); });
    $('gform').addEventListener('submit', async e => {
      e.preventDefault(); const code = $('gcode').value.trim(), msg = $('gmsg'); if (!code) return;
      $('ggo').disabled = true; msg.textContent = 'Checking\u2026';
      try {
        const r = await fetch((window.__mbApi || F.api).replace('/sync', '/push/key'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
        if (r.ok) { ls('code', code); msg.textContent = ''; askWho(); }
        else if (r.status === 403) msg.textContent = "That's not the code. Try again.";
        else msg.textContent = "Couldn't check just now. Try again in a minute.";
      } catch (err) { msg.textContent = "Couldn't check. Are you online?"; }
      $('ggo').disabled = false;
    });
  },
};
