#!/bin/bash
# Setup domestic VLESS+REALITY entry on main server 185.26.33.227 chained to NL exit
PUB_B64='LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUlJQklqQU5CZ2txaGtpRzl3MEJBUUVGQUFPQ0FROEFNSUlCQ2dLQ0FRRUF4NFd5VHhRSGE4RW44dkMwWVFFbQp0TS9jWmR0eG1GNHdrT243UEI4Z21xOC9kWGMyd29KNG1yTHUxNS9jQStpcUxaUStVa0pDYjR6SktTK0ZnZjNlCi91Y2JsVGVFTEVGK3dGRDFVeEI5QWFjWGplR0MvczdpTk1XTzNqenlrMGJQYUVEU0pQRjRST1VRSW9reC94UTQKSDU5eitGbmFNSmJwQlVkcjJYSmk2YW5yNjZOVDcvei9SY3ppdytEWDczUkExMzEzTVUrQjlKaFUzei9tNHo2Ugp0dnFuejNPMUVWZDNOemQ3SFQyU0JnK3hCRFZmU2tGZ3FoMGRFVXF0YWdtbkhwTG9BdTg3T1ZvaFFGaEJkL2V6CndlNlFNNE56bVJDUnRPTEo0MVl2S3FKMmNqN0pxNjFWN3p0WSs2Zzd3Ri9JNWJ5SCtjRzVXeC9PcGk4cm81WUYKQ3dJREFRQUIKLS0tLS1FTkQgUFVCTElDIEtFWS0tLS0tCg=='
echo "$PUB_B64" | base64 -d > /tmp/pub.pem
CFG=/usr/local/etc/xray/config.json
BK=/root/xray-config-before-ir-20270101.json
cp -p "$CFG" "$BK" && chmod 600 "$BK" && echo backup_ok
NEW_UUID=$(xray uuid | tr -d '\r\n')
KP=$(xray x25519)
NEW_PRIV=$(echo "$KP" | sed -n 's/^PrivateKey: //p' | head -1)
NEW_PUB=$(echo "$KP" | sed -n 's/^.*PublicKey[^:]*: //p' | head -1)
NEW_SID=$(python3 -c 'import secrets;print(secrets.token_hex(8))')
echo "gen ulen=${#NEW_UUID} privlen=${#NEW_PRIV} publen=${#NEW_PUB} sidlen=${#NEW_SID}"
if [ ${#NEW_PRIV} -lt 20 ] || [ ${#NEW_PUB} -lt 20 ] || [ ${#NEW_UUID} -lt 30 ]; then echo GEN_FAIL; exit 1; fi
export NEW_UUID NEW_PRIV NEW_SID
python3 - <<'PY'
import json, os, copy
cfg='/usr/local/etc/xray/config.json'
c=json.load(open(cfg))
uuid=os.environ['NEW_UUID']; priv=os.environ['NEW_PRIV']; sid=os.environ['NEW_SID']
c['inbounds']=[i for i in c.get('inbounds',[]) if i.get('tag')!='ir-entry' and i.get('port')!=8444]
c['inbounds'].append({"tag":"ir-entry","listen":"0.0.0.0","port":8444,"protocol":"vless","settings":{"clients":[{"id":uuid,"flow":"xtls-rprx-vision"}],"decryption":"none"},"streamSettings":{"network":"tcp","security":"reality","realitySettings":{"show":False,"dest":"www.microsoft.com:443","xver":0,"serverNames":["www.microsoft.com"],"privateKey":priv,"shortIds":[sid]}},"sniffing":{"enabled":True,"destOverride":["http","tls","quic"]}})
obs=[o for o in c.get('outbounds',[]) if o.get('tag')!='nl-exit']
relay=[o for o in obs if o.get('tag')=='relay']
if not relay: print('NO_RELAY'); raise SystemExit(1)
nl=copy.deepcopy(relay[0]); nl['tag']='nl-exit'
nl['settings']=dict(nl.get('settings',{})); nl['settings']['address']='nl-ams05.altare.global'; nl['settings']['port']=28586
obs.insert([i for i,o in enumerate(obs) if o.get('tag')=='relay'][0]+1, nl)
c['outbounds']=obs
rt=c.get('routing') or {}
rules=[r for r in (rt.get('rules') or []) if 'ir-entry' not in (r.get('inboundTag') or [])]
rules.append({"type":"field","inboundTag":["ir-entry"],"protocol":["bittorrent"],"outboundTag":"block"})
rules.append({"type":"field","inboundTag":["ir-entry"],"outboundTag":"nl-exit"})
rt['rules']=rules; c['routing']=rt
tmp=cfg+'.tmp'
json.dump(c,open(tmp,'w'),indent=2); os.chmod(tmp,0o600); os.replace(tmp,cfg)
print('updated in:',[(i.get('port'),i.get('tag')) for i in c['inbounds']],'out:',[o.get('tag') for o in c['outbounds']],'rules',len(rules))
PY
xray run -test -c "$CFG" >/tmp/xtest.out 2>&1; RC=$?
tail -3 /tmp/xtest.out; echo test_rc=$RC
if [ $RC -ne 0 ]; then echo RESTORING; cp -p "$BK" "$CFG"; exit 1; fi
python3 - <<'PY'
import os, signal, time, subprocess
pids=[]
for pid in os.listdir('/proc'):
    if not pid.isdigit(): continue
    try: s=[a.decode(errors='ignore') for a in open('/proc/%s/cmdline'%pid,'rb').read().split(b'\0') if a]
    except Exception: continue
    if s and 'xray' in os.path.basename(s[0]) and '/usr/local/etc/xray/config.json' in s: pids.append(int(pid))
print('old pids', pids)
for p in pids:
    try: os.kill(p, signal.SIGTERM)
    except ProcessLookupError: pass
for _ in range(20):
    if all(not os.path.exists('/proc/%d'%p) for p in pids): break
    time.sleep(0.25)
for p in pids:
    if os.path.exists('/proc/%d'%p):
        try: os.kill(p, signal.SIGKILL)
        except ProcessLookupError: pass
log=open('/var/log/xray-main.log','ab')
proc=subprocess.Popen(['/usr/local/bin/xray','run','-config','/usr/local/etc/xray/config.json'], stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
print('new xray pid', proc.pid)
PY
umask 077
printf 'NEW_UUID=%s\nNEW_PUB=%s\nNEW_SID=%s\n' "$NEW_UUID" "$NEW_PUB" "$NEW_SID" > /root/xray-ir-entry.env
chmod 600 /root/xray-ir-entry.env
LINK="vless://${NEW_UUID}@185.26.33.227:8444?encryption=none&flow=xtls-rprx-vision&security=reality&sni=www.microsoft.com&fp=chrome&pbk=${NEW_PUB}&sid=${NEW_SID}&type=tcp#Ritro-IR"
printf '%s\n' "$LINK" > /root/xray-ir-link.txt
chmod 600 /root/xray-ir-link.txt
sleep 2
ufw allow 8444/tcp >/dev/null 2>&1
echo '== ufw =='; ufw status | grep -E '8443|8444'
echo '== listen =='; ss -lntp | grep -E ':(8443|8444)\b'
