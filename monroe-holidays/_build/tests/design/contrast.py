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
 ('.note / --sub on --frost (14.5px helper text everywhere)', '#557064', '#EEF3F0'),
 ('--sub on white (schedule time, item meta 13.5px, board)', '#557064', '#FFFFFF'),
 ('.small 13.5px --sub on --frost', '#557064', '#EEF3F0'),
 ('tab label inactive (12px/700) --sub on white', '#557064', '#FFFFFF'),
 ('.tba "time to come" #8a6a1c on white (14.5px)', '#8a6a1c', '#FFFFFF'),
 ('.sched li.today: --sub on #FFF7E3', '#557064', '#FFF7E3'),
 ('schedule date numeral --berry on white', '#C4243A', '#FFFFFF'),
 ('white on --berry (primary button)', '#FFFFFF', '#C4243A'),
 ('--night on --gilt (gold button)', '#0B2820', '#E2B24A'),
 ('white on --spruce (dark button, chip.on, layer bar)', '#FFFFFF', '#123B2E'),
 ('.music span #B9D3C7 on --night', '#B9D3C7', '#0B2820'),
 ('.music .go #062b14 on Spotify green', '#062b14', '#1DB954'),
 ('gcard white on g5 Charades #B5651D', '#FFFFFF', '#B5651D'),
 ('gcard sub text (white @ .92) on #B5651D', mix('#FFFFFF', '#B5651D', .92), '#B5651D'),
 ('gcard white on g7 lightest stop #c4721e', '#FFFFFF', '#c4721e'),
 ('gcard white on g3 #2F5D8C', '#FFFFFF', '#2F5D8C'),
 ('gcard white on g4 #7A4A9E', '#FFFFFF', '#7A4A9E'),
 ('gcard white on g6 #3C6E47', '#FFFFFF', '#3C6E47'),
 ('gcard white on g1 --berry', '#FFFFFF', '#C4243A'),
 ('.item.got .nm #55665e on #F3F6F4', '#55665e', '#F3F6F4'),
 ('.tag.taken #4d5d55 on #E4E9E6', '#4d5d55', '#E4E9E6'),
 ('.tag.mine #6b4c0b on #FBEFD2', '#6b4c0b', '#FBEFD2'),
 ('.scope --spruce on --mint', '#123B2E', '#DCEBE3'),
 ('.chip small (count) ink @ .65 on white', mix('#16241E', '#FFFFFF', .65), '#FFFFFF'),
 ('.chip.on small (count) white @ .65 on spruce', mix('#FFFFFF', '#123B2E', .65), '#123B2E'),
 ('.tkh #8a7a62 on ticket #fffdf5 (11.5px)', '#8a7a62', '#fffdf5'),
 ('.sig #8a7a62 on ticket (12.5px)', '#8a7a62', '#fffdf5'),
 ('.why span #8a7a62 on ticket', '#8a7a62', '#fffdf5'),
 ('.stamp.gold #9a6a08 on ticket', '#9a6a08', '#fffdf5'),
 ('.nnnote #d9c3b0 on #1c0509', '#d9c3b0', '#1c0509'),
 ('.dkp span #e9dfd3 on #221a15 (11.5px)', '#e9dfd3', '#221a15'),
 ('.dkg #d8cbbd on #2b221c', '#d8cbbd', '#2b221c'),
 ('.sky .cd small #B9D3C7 on ~#1b3a55', '#B9D3C7', '#1b3a55'),
 ('.sky .st #dfe9f2 on #0d2238', '#dfe9f2', '#0d2238'),
 ('santa map land #21486a on sea #0b1d31 (non-text)', '#21486a', '#0b1d31'),
 ('.opt small --sub on white', '#557064', '#FFFFFF'),
 ('.secret.hid #cfe0d8 on stripe #17463a', '#cfe0d8', '#17463a'),
 ('.joke .m #c9d3ea @ .9 on ~#232b48 (12px)', mix('#c9d3ea', '#232b48', .9), '#232b48'),
 ('--line border #D3DFD8 on white (control outline, non-text 3:1)', '#D3DFD8', '#FFFFFF'),
 ('--line border on --frost', '#D3DFD8', '#EEF3F0'),
 ('white card on --frost (surface separation)', '#FFFFFF', '#EEF3F0'),
 ('placeholder (Chrome default #757575) on white', '#757575', '#FFFFFF'),
 ('.opt.right border #2E8B57 vs .opt.wrong border #C4243A (red/green only)', '#2E8B57', '#C4243A'),
 ('.sched li.past opacity .45: ink@.45 on white', mix('#16241E', '#FFFFFF', .45), '#FFFFFF'),
 ('.sched li.past sub@.45 on white', mix('#557064', '#FFFFFF', .45), '#FFFFFF'),
 ('.btn[disabled] white@.45 on berry over frost', mix('#FFFFFF', mix('#C4243A', '#EEF3F0', .45), 1), mix('#C4243A', '#EEF3F0', .45)),
]
for name, a, b in pairs:
    r = cr(a, b)
    flag = 'FAIL AA' if r < 4.5 else ('AA (not AAA)' if r < 7 else 'AAA')
    print('%5.2f:1  %-13s %s' % (r, flag, name))
