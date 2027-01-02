#!/usr/bin/env bash
# VLESS + WebSocket + TLS inbound behind the existing nginx on the main server (ritrohub.ir)
#
# - installs /usr/local/etc/xray/config-ws.json (xray listens on 127.0.0.1:10080, ws path /ws)
# - starts it in a detached keep-alive loop; the existing /usr/local/etc/xray/config.json and
#   its xray processes (relay on 8443 / ir-entry on 8444) are NOT touched
# - inserts the /ws location into the ritrohub.ir nginx :443 server block (idempotent),
#   tests nginx -t and reloads
# - prints the ready client share link
#
# Run on the main server as root:  bash ws-setup.sh

set -euo pipefail

UUID="4852d1e7-6552-4a19-a0da-cf32d6bc94e5"
DOMAIN="ritrohub.ir"
WS_PORT=10080
SRC_DIR="$(cd "$(dirname "$0")" && pwd)"

XRAY_DIR="/usr/local/etc/xray"
CONF="$XRAY_DIR/config-ws.json"
RUNNER="/usr/local/bin/xray-ws-run.sh"
LOGFILE="/var/log/xray-ws.log"
PIDFILE="/run/xray-ws.pid"

XRAY_BIN="$(command -v xray || true)"
[ -n "$XRAY_BIN" ] || XRAY_BIN="/usr/local/bin/xray"
if [ ! -x "$XRAY_BIN" ]; then
  echo "ERROR: xray binary not found ($XRAY_BIN)" >&2
  exit 1
fi

echo "== 1/4 xray config =="
mkdir -p "$XRAY_DIR"
if [ -f "$CONF" ]; then
  cp -p "$CONF" "$CONF.bak-$(date +%Y%m%d-%H%M%S)"
fi
install -m 600 "$SRC_DIR/xray-ws.json" "$CONF"
if ! "$XRAY_BIN" run -test -c "$CONF" > /tmp/xray-ws-test.out 2>&1; then
  tail -5 /tmp/xray-ws-test.out >&2
  echo "ERROR: xray config test failed" >&2
  exit 1
fi
tail -2 /tmp/xray-ws-test.out
echo "installed $CONF"

echo "== 2/4 start xray-ws keep-alive loop (existing config.json untouched) =="
cat > "$RUNNER" <<RUNNER_EOF
#!/bin/sh
# keep-alive loop for the VLESS+WS inbound only (config-ws.json). Never touches config.json.
while true; do
  "$XRAY_BIN" run -c "$CONF" >> "$LOGFILE" 2>&1
  sleep 2
done
RUNNER_EOF
chmod 755 "$RUNNER"

# stop only an older ws runner/xray-ws process (brackets keep pkill from matching itself)
pkill -f '[x]ray-ws-run.sh' 2>/dev/null || true
pkill -f '[c]onfig-ws.json' 2>/dev/null || true
sleep 1
setsid nohup "$RUNNER" >/dev/null 2>&1 < /dev/null &
echo $! > "$PIDFILE"
sleep 2

listening() {
  if command -v ss >/dev/null 2>&1; then
    ss -lnt 2>/dev/null | grep -q "127.0.0.1:$WS_PORT "
  else
    hex=$(printf '%04X' "$WS_PORT")
    grep -qi ":$hex " /proc/net/tcp /proc/net/tcp6 2>/dev/null
  fi
}
if listening; then
  echo "xray-ws listening on 127.0.0.1:$WS_PORT"
else
  echo "ERROR: nothing listening on 127.0.0.1:$WS_PORT (see $LOGFILE)" >&2
  tail -5 "$LOGFILE" >&2 || true
  exit 1
fi

echo "== 3/4 nginx /ws location =="
NGX_RC=0
python3 - "$SRC_DIR/nginx-location.conf" "$DOMAIN" <<'PY' || NGX_RC=$?
import glob, os, re, shutil, sys, time
conf_path, domain = sys.argv[1], sys.argv[2]
block = open(conf_path).read()
cands = []
seen = set()
for d in ['/etc/nginx/sites-available', '/etc/nginx/sites-enabled', '/etc/nginx/conf.d', '/etc/nginx']:
    for p in sorted(glob.glob(d + '/*')):
        if not os.path.isfile(p):
            continue
        base = os.path.basename(p)
        if '.bak' in base or base.endswith(('.old', '.orig', '.save', '.disabled')):
            continue
        rp = os.path.realpath(p)
        if rp in seen:
            continue
        seen.add(rp)
        cands.append(p)

def snippet():
    lines = block.splitlines()
    for i, ln in enumerate(lines):
        if ln.strip().startswith('location = /ws'):
            return '\n'.join(lines[i:]).rstrip('\n')
    return block

target = None
edit_at = None
for p in cands:
    try:
        t = open(p, errors='ignore').read()
    except Exception:
        continue
    for sm in re.finditer(r'\bserver\s*\{', t):
        depth = 0
        m = sm.end() - 1
        while m < len(t):
            if t[m] == '{':
                depth += 1
            elif t[m] == '}':
                depth -= 1
                if depth == 0:
                    break
            m += 1
        if depth != 0:
            continue
        blk = t[sm.start():m + 1]
        if not re.search(r'server_name[^;]*\b' + re.escape(domain) + r'\b', blk):
            continue
        if not re.search(r'listen[^;]*\b443\b', blk) and not re.search(r'listen[^;]*\bssl\b', blk):
            continue
        target = p
        lm = re.search(r'^[ \t]*location\s+/\s*\{', blk, re.M)
        if lm:
            edit_at = sm.start() + lm.start()
        else:
            # no catch-all location / in this server: insert before the block's closing brace
            edit_at = m
            while edit_at > sm.start() and t[edit_at - 1] in ' \t':
                edit_at -= 1
            line_start = t.rfind('\n', 0, edit_at) + 1
            if t[line_start:edit_at].strip() == '':
                edit_at = line_start
        break
    if target:
        break

if target is None:
    print('NGINX_TARGET_NOT_FOUND: add the block below inside the %s :443 server, before location /' % domain)
    print(snippet())
    sys.exit(2)

t = open(target).read()
if 'location = /ws' in t:
    print('NGINX_ALREADY_PRESENT in', target)
    sys.exit(0)

bak = target + '.bak-ws-' + time.strftime('%Y%m%d-%H%M%S')
shutil.copy2(target, bak)
open(target, 'w').write(t[:edit_at] + snippet() + '\n\n' + t[edit_at:])
open('/tmp/nginx-ws-edit.txt', 'w').write(target + '\n' + bak + '\n')
print('NGINX_EDITED', target)
print('backup:', bak)
PY

if [ "$NGX_RC" -eq 0 ]; then
  if nginx -t > /tmp/nginx-ws-test.out 2>&1; then
    if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet nginx 2>/dev/null; then
      systemctl reload nginx
    else
      nginx -s reload
    fi
    echo "nginx reloaded"
  else
    tail -5 /tmp/nginx-ws-test.out >&2
    echo "ERROR: nginx -t failed, restoring the nginx file" >&2
    if [ -f /tmp/nginx-ws-edit.txt ]; then
      target="$(sed -n 1p /tmp/nginx-ws-edit.txt)"
      bak="$(sed -n 2p /tmp/nginx-ws-edit.txt)"
      if [ -f "$bak" ]; then cp -p "$bak" "$target" && echo "restored $target" >&2; fi
    fi
    exit 1
  fi
else
  echo "NOTE: nginx not changed. Add nginx-location.conf inside the $DOMAIN :443 server before 'location /', then run: nginx -t && nginx -s reload"
fi

echo "== 4/4 checks =="
code="$(curl -sk -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/ws" || true)"
echo "plain GET https://$DOMAIN/ws -> HTTP $code (expect 404; a real WebSocket upgrade goes to xray)"
root="$(curl -sk -o /dev/null -w '%{http_code}' --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/" || true)"
echo "site root -> HTTP $root"

LINK="vless://${UUID}@${DOMAIN}:443?encryption=none&security=tls&sni=${DOMAIN}&fp=chrome&type=ws&path=%2Fws#Ritro-WS"
echo "$LINK" > /root/xray-ws-link.txt
chmod 600 /root/xray-ws-link.txt
echo
echo "SHARE LINK:"
echo "$LINK"
