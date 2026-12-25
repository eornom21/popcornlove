#!/usr/bin/env python3
"""Gives the site a new version: every ?v= stamp in index.html, the "Version" line at the bottom of each page, and sw.js.
   python3 2035/_build/stamp.py            (next stamp for today: 20261224c -> 20261224d)
Run it last, right before committing. The Check for the latest version button compares the page's stamp with the one in sw.js."""
import os, re, subprocess, sys, datetime, zoneinfo
here = os.path.dirname(os.path.abspath(__file__)); p = os.path.join(here, '..', 'index.html'); h = open(p).read()
now = datetime.datetime.now(zoneinfo.ZoneInfo('America/Los_Angeles')); day = now.strftime('%Y%m%d')
old = re.search(r'data\.js\?v=(\w+)', h).group(1)
new = day + (chr(ord(old[8]) + 1) if old[:8] == day and len(old) > 8 else 'a')
h = h.replace(old, new)
h, n = re.subn(r"BUILT='[^']*'", "BUILT='%s'" % (now.strftime('%b ') + str(now.day) + now.strftime(', %Y, ') + now.strftime('%I:%M %p').lstrip('0')), h)
assert n == 1; open(p, 'w').write(h); print(old, '->', new); subprocess.check_call([sys.executable, os.path.join(here, 'make_sw.py')])
