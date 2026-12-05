def lum(h):
    h = h.lstrip('#'); r, g, b = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
def cr(a, b):
    la, lb = lum(a), lum(b); hi, lo = max(la, lb), min(la, lb); return (hi + 0.05) / (lo + 0.05)
def mix(fg, bg, a):
    fg, bg = fg.lstrip('#'), bg.lstrip('#')
    return '#' + ''.join('%02x' % round(int(fg[i:i+2], 16) * a + int(bg[i:i+2], 16) * (1 - a)) for i in (0, 2, 4))
pairs = [
 ('.note / --sub on --bg (14.5px helper text everywhere)', '#565D80', '#F1F2F9'),
 ('--sub on white (schedule time, item meta 13.5px, board)', '#565D80', '#FFFFFF'),
 ('.small 13.5px --sub on --bg', '#565D80', '#F1F2F9'),
 ('tab label inactive (12px/700) --sub on white', '#565D80', '#FFFFFF'),
 ('.tba "time to come" #8a6a1c on white (14.5px)', '#8a6a1c', '#FFFFFF'),
 ('.sched li.today: --sub on #FFF7E3', '#565D80', '#FFF7E3'),
 ('schedule date numeral --berry on white', '#C4243A', '#FFFFFF'),
 ('white on --berry (primary button)', '#FFFFFF', '#C4243A'),
 ('--night on --gilt (gold button)', '#141A3A', '#E2B24A'),
 ('white on --deep (dark button, chip.on, layer bar)', '#FFFFFF', '#252E5E'),
 ('.music span #C5CAE6 on --night', '#C5CAE6', '#141A3A'),
 ('.music .go #062b14 on Spotify green', '#062b14', '#1DB954'),
 ('game tile line --sub on white (13.5px)', '#565D80', '#FFFFFF'),
 ('Lists switch, unpicked label --sub on --tint', '#565D80', '#E3E6F5'),
 ('.lhint --sub on --bg (13.5px)', '#565D80', '#F1F2F9'),
 ('h2 --deep on --bg', '#252E5E', '#F1F2F9'),
 ('scoreboard leader --berry on white', '#C4243A', '#FFFFFF'),
 ('tree card line #D5DAF0 on #2E3A78', '#D5DAF0', '#2E3A78'),
 ('.item.got .nm #5B6282 on #F4F5FA', '#5B6282', '#F4F5FA'),
 ('.tag.taken #4E5576 on #E6E8F2', '#4E5576', '#E6E8F2'),
 ('.tag.mine #6b4c0b on #FBEFD2', '#6b4c0b', '#FBEFD2'),
 ('.scope --deep on --tint', '#252E5E', '#E3E6F5'),
 ('.chip small (count) ink @ .65 on white', mix('#171B33', '#FFFFFF', .65), '#FFFFFF'),
 ('.chip.on small (count) white @ .65 on deep', mix('#FFFFFF', '#252E5E', .65), '#252E5E'),
 ('.tkh #75664f on ticket #fffdf5 (11.5px)', '#75664f', '#fffdf5'),
 ('.sig #75664f on ticket (12.5px)', '#75664f', '#fffdf5'),
 ('.why span #75664f on ticket', '#75664f', '#fffdf5'),
 ('.stamp.gold #9a6a08 on ticket', '#9a6a08', '#fffdf5'),
 ('.nnnote #d9c3b0 on #1c0509', '#d9c3b0', '#1c0509'),
 ('.dkp span #e9dfd3 on #221a15 (11.5px)', '#e9dfd3', '#221a15'),
 ('.dkg #d8cbbd on #2b221c', '#d8cbbd', '#2b221c'),
 ('.sky .cd small #C5CAE6 on ~#263375', '#C5CAE6', '#263375'),
 ('.sky .st #dfe9f2 on #171F4D', '#dfe9f2', '#171F4D'),
 ('santa map land #2F3F7E on sea #0E1536 (non-text)', '#2F3F7E', '#0E1536'),
 ('.opt small --sub on white', '#565D80', '#FFFFFF'),
 ('.secret.hid #D5DAF0 on stripe #303B74', '#D5DAF0', '#303B74'),
 ('.joke .m #c9d3ea @ .9 on ~#232b48 (12px)', mix('#c9d3ea', '#232b48', .9), '#232b48'),
 ('--line border #D7DAEA on white (control outline, non-text 3:1)', '#D7DAEA', '#FFFFFF'),
 ('--line border on --bg', '#D7DAEA', '#F1F2F9'),
 ('white card on --bg (surface separation)', '#FFFFFF', '#F1F2F9'),
 ('placeholder (Chrome default #757575) on white', '#757575', '#FFFFFF'),
 ('.opt.right border #2E8B57 vs .opt.wrong border #C4243A (red/green only)', '#2E8B57', '#C4243A'),
 ('.sched li.past opacity .62: ink@.62 on white', mix('#171B33', '#FFFFFF', .62), '#FFFFFF'),
 ('.sched li.past sub@.62 on white', mix('#565D80', '#FFFFFF', .62), '#FFFFFF'),
 ('.btn[disabled] white@.45 on berry over frost', mix('#FFFFFF', mix('#C4243A', '#F1F2F9', .45), 1), mix('#C4243A', '#F1F2F9', .45)),
]
for name, a, b in pairs:
    r = cr(a, b)
    flag = 'FAIL AA' if r < 4.5 else ('AA (not AAA)' if r < 7 else 'AAA')
    print('%5.2f:1  %-13s %s' % (r, flag, name))
