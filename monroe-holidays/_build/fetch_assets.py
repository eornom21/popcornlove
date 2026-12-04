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
    open(os.path.join(out, name + '.png'), 'wb').write(data); ok += 1
    print(name, len(data))
print('downloaded', ok)
