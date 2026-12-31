#!/usr/bin/env bash
set -e
python3 - <<'PY'
import json, urllib.request, os
out='/opt/mc/plugins'
for slug in ['auction-house-plugin','huskhomes']:
    req=urllib.request.Request('https://api.modrinth.com/v2/project/%s/version'%slug, headers={'User-Agent':'ritro-mc/1.0'})
    data=json.load(urllib.request.urlopen(req, timeout=20))
    pick=None
    for v in data:
        if '1.21.11' in (v.get('game_versions') or []) and 'paper' in [l.lower() for l in (v.get('loaders') or [])]:
            pick=v; break
    if pick is None:
        for v in data:
            if '1.21.11' in (v.get('game_versions') or []):
                pick=v; break
    if pick is None: pick=data[0]
    f=pick['files'][0]
    urllib.request.urlretrieve(f['url'], os.path.join(out, f['filename']))
    print(slug, '->', f['filename'], pick.get('version_number'))
PY
sed -i 's/^view-distance=.*/view-distance=4/' /opt/mc/server.properties || true
sed -i 's/^simulation-distance=.*/simulation-distance=3/' /opt/mc/server.properties || true
grep -E 'view-distance|simulation-distance|max-players' /opt/mc/server.properties
ls /opt/mc/plugins
PAT=$(printf 'paper%sjar nogui' '.'); pkill -f "$PAT"; echo restarted
