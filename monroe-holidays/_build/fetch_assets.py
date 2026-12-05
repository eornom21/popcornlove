"""Downloads the Higgsfield pictures listed in assets.tsv into monroe-holidays/_assets_tmp/ (scratch, never main).
Run by .github/workflows/mh-assets.yml."""
import os, urllib.request
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, '..', '_assets_tmp'); os.makedirs(out, exist_ok=True)
ok = 0
for line in open(os.path.join(here, 'assets.tsv')):
    if not line.strip(): continue
    name, url = line.strip().split('\t')
    assert url.startswith('https://d8j0ntlcm91z4.cloudfront.net/'), url
    data = urllib.request.urlopen(url, timeout=60).read()
    ext = os.path.splitext(url)[1].lower() if os.path.splitext(url)[1].lower() in ('.png', '.jpg', '.mp4', '.webp', '.wav', '.mp3') else '.png'
    open(os.path.join(out, name + ext), 'wb').write(data); ok += 1
    print(name, len(data))
print('downloaded', ok)
