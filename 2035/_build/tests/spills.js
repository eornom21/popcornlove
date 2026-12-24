(function(){
  // Layout check, run inside the page (any browser engine). It reports any text that sticks out of the table cell,
  // or the grid or flex item, that it sits in. Boxes that clip or scroll on purpose are skipped.
  // Returns one line: "<route> @<width>: N spills of M texts ...".
  function tr(n){ var r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); }
  var spills = [], seen = {}, w = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT), n, checked = 0;
  while ((n = w.nextNode())) {
    var s = n.nodeValue.trim(); if (s.length < 2) continue;
    var el = n.parentElement, cs0 = getComputedStyle(el); if (cs0.visibility === 'hidden' || cs0.display === 'none') continue;
    var R = tr(n); if (!R.width || !R.height) continue; checked++;
    for (var c = el; c && c.id !== 'app'; c = c.parentElement) {
      var cs = getComputedStyle(c);
      if (cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis') break;
      var isCell = c.tagName === 'TD' || c.tagName === 'TH', pd = c.parentElement ? getComputedStyle(c.parentElement).display : '';
      if (!isCell && !/grid|flex/.test(pd)) continue;
      var C = c.getBoundingClientRect(), over = Math.max(R.right - C.right, C.left - R.left);
      if (over > 1.5) { var key = s.slice(0, 20) + '|' + c.tagName; if (!seen[key]) { seen[key] = 1; spills.push(s.slice(0, 26) + ' +' + Math.round(over) + ' in ' + c.tagName.toLowerCase() + (c.className ? '.' + String(c.className).split(' ')[0] : '')); } break; }
    }
  }
  var g = document.querySelector('table.grid'), extra = g ? ' | grid name column ' + Math.round(g.querySelector('tbody th').getBoundingClientRect().width) : '';
  var over = document.documentElement.scrollWidth - innerWidth; if (over > 0) extra += ' | PAGE WIDER THAN SCREEN by ' + over;
  return location.hash + ' @' + innerWidth + ': ' + spills.length + ' spills of ' + checked + ' texts' + extra + (spills.length ? ' -> ' + spills.slice(0, 10).join('; ') + (spills.length > 10 ? ' ...' : '') : '');
})()
