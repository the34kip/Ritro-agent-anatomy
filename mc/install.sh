#!/usr/bin/env bash
set -e
MC=/opt/mc
mkdir -p "$MC/plugins"
cd "$MC"
# Paper 1.21.11 latest build
URL=$(curl -sS https://fill.papermc.io/v3/projects/paper/versions/1.21.11/builds/latest | python3 -c 'import sys,json;print(json.load(sys.stdin)["downloads"]["server:default"]["url"])')
echo "paper url: $URL"
curl -sSL -o paper.jar "$URL"
ls -la paper.jar
python3 - <<'PY'
import json, urllib.request, urllib.parse, os
out='/opt/mc/plugins'
for slug in ['authmereloaded','simple-voice-chat','spark','chunky']:
    try:
        req=urllib.request.Request('https://api.modrinth.com/v2/project/%s/version'%slug, headers={'User-Agent':'ritro-mc/1.0'})
        data=json.load(urllib.request.urlopen(req, timeout=20))
        if not isinstance(data, list) or not data:
            print(slug,'no versions'); continue
        # prefer version supporting 1.21.11 or latest
        pick=None
        for v in data:
            if '1.21.11' in (v.get('game_versions') or []) and 'paper' in [l.lower() for l in (v.get('loaders') or [])]:
                pick=v; break
        if pick is None:
            for v in data:
                if 'paper' in [l.lower() for l in (v.get('loaders') or [])] or 'bukkit' in [l.lower() for l in (v.get('loaders') or [])]:
                    pick=v; break
        if pick is None: pick=data[0]
        f=pick['files'][0]
        dest=os.path.join(out, f['filename'])
        urllib.request.urlretrieve(f['url'], dest)
        print(slug, '->', f['filename'], pick.get('version_number'), pick.get('game_versions')[:3])
    except Exception as e:
        print(slug, 'ERR', e)
PY
# server.properties for offline mode + port 31183
if [ ! -f server.properties ]; then
  cat > server.properties <<'EOF'
server-port=31183
online-mode=false
motd=Ritro MC
max-players=30
view-distance=6
simulation-distance=4
enable-command-block=true
EOF
  echo 'eula=true' > eula.txt
fi
ls -la "$MC" "$MC/plugins"
