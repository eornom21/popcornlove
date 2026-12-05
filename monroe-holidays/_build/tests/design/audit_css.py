import re, collections, json, os
SRC = os.environ.get('MH_ROOT', os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))) + '/_build/src/'
css = open(SRC + 'style.css', encoding='utf-8').read()
js = ''.join(open(SRC + f, encoding='utf-8').read() for f in ['core.js','games.js','fun.js','photos.js','santa.js','deck.js','main.js'])
html = open(SRC + 'shell.html', encoding='utf-8').read()

# ---- font sizes ----
sizes = collections.Counter()
for m in re.finditer(r'font-size:\s*([0-9.]+)px', css): sizes[float(m.group(1))] += 1
for m in re.finditer(r'font:\s*(?:\d{3}|normal|bold)?\s*(?:\d{3}\s+)?([0-9.]+)px', css): sizes[float(m.group(1))] += 1
inline = collections.Counter()
for m in re.finditer(r'font-size:\s*([0-9.]+)px', js + html): inline[float(m.group(1))] += 1
print('distinct px font sizes in style.css:', len(sizes))
print(' ', sorted(sizes.items()))
print('inline font sizes in JS/HTML:', sorted(inline.items()))
# fluid
print('fluid sizes:', re.findall(r'font:[^;]*min\([^;]*', css))

# ---- weights ----
w = collections.Counter(re.findall(r'font-weight:\s*(\d+)', css)) + collections.Counter(m for m in re.findall(r'font:\s*(\d{3})\s', css))
print('weights:', sorted(w.items()))

# ---- radii ----
rad = collections.Counter()
for m in re.finditer(r'border-radius:\s*([^;}]+)', css): rad[m.group(1).strip()] += 1
print('distinct border-radius values:', len(rad)); print(' ', sorted(rad.items(), key=lambda x: -x[1]))

# ---- colours ----
cols = collections.Counter(c.lower() for c in re.findall(r'#[0-9a-fA-F]{3,8}\b', css))
print('distinct hex colours in style.css:', len(cols))
print(' ', sorted(cols.items(), key=lambda x: -x[1]))
rg = collections.Counter(re.sub(r'\s', '', c) for c in re.findall(r'rgba?\([^)]*\)', css))
print('distinct rgb()/rgba() colours:', len(rg))
jscols = collections.Counter(c.lower() for c in re.findall(r"#[0-9a-fA-F]{6}\b", js))
print('hex colours in JS:', len(jscols), sorted(jscols.items(), key=lambda x: -x[1])[:30])

# ---- z-index ----
print('z-index:', sorted(collections.Counter(re.findall(r'z-index:\s*(\d+)', css)).items(), key=lambda x: int(x[0])))
# ---- durations / easings ----
dur = collections.Counter(re.findall(r'(?<![\w.])(\d*\.?\d+)s\b', ' '.join(re.findall(r'(?:transition|animation)[^;}]*', css))))
print('distinct durations:', len(dur), sorted(dur.items(), key=lambda x: float(x[0])))
print('easings:', collections.Counter(re.findall(r'cubic-bezier\([^)]*\)|ease-in-out|ease-out|ease-in|linear|steps\([^)]*\)|\bease\b', css)).most_common())
# ---- min heights of controls ----
for sel in ['.btn', '.btn.big', '.chip', '.chip.sm', '.item .acts .btn', '.who,.snowb', '.rkb', '.dkb', '.dkg', '.dkx', '.layer .x', '.dtools .c', '.dtools .t', 'nav.tabs button']:
    m = re.search(re.escape(sel) + r'\{([^}]*)\}', css)
    if m:
        print(sel, '->', [x for x in m.group(1).split(';') if re.search(r'height|padding|font-size|width', x)])
# ---- emoji in the UI strings ----
emo = re.findall(r'[\U0001F300-\U0001FAFF☀-➿⭐⬆⬇↔➕❓✏]️?', js + html)
print('emoji occurrences in JS+HTML (incl. data-free UI code):', len(emo), 'distinct:', len(set(emo)))
print(' ', collections.Counter(emo).most_common(60))
