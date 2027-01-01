#!/bin/bash
# Verify new IR entry chain + old inbound, then print encrypted vless link
. /root/xray-ir-entry.env
echo "cred_lens uuid=${#NEW_UUID} publen=${#NEW_PUB} sid=${#NEW_SID}"
export NEW_UUID NEW_PUB NEW_SID
python3 - <<'PY'
import json,os
c1={"log":{"loglevel":"warning"},"inbounds":[{"listen":"127.0.0.1","port":10809,"protocol":"socks","settings":{"udp":True}}],
"outbounds":[{"tag":"proxy","protocol":"vless","settings":{"address":"127.0.0.1","port":8444,"id":os.environ['NEW_UUID'],"encryption":"none","flow":"xtls-rprx-vision"},
"streamSettings":{"network":"tcp","security":"reality","realitySettings":{"fingerprint":"chrome","serverName":"www.microsoft.com","publicKey":os.environ['NEW_PUB'],"shortId":os.environ['NEW_SID']}}}]}
json.dump(c1,open('/tmp/xc_new.json','w'))
PY
setsid nohup /usr/local/bin/xray run -c /tmp/xc_new.json >/tmp/xc_new.log 2>&1 &
CPID=$!
sleep 2
echo -n "new_exit_ip="; curl -s --max-time 25 -x socks5h://127.0.0.1:10809 https://api.ipify.org; echo
kill $CPID 2>/dev/null
export OLD_UUID=$(python3 -c "import json;c=json.load(open('/usr/local/etc/xray/config.json'));print([i for i in c['inbounds'] if i.get('port')==8443][0]['settings']['clients'][0]['id'])")
export OLD_SID=$(python3 -c "import json;c=json.load(open('/usr/local/etc/xray/config.json'));print([i for i in c['inbounds'] if i.get('port')==8443][0]['streamSettings']['realitySettings']['shortIds'][0])")
OLD_PRIV=$(python3 -c "import json;c=json.load(open('/usr/local/etc/xray/config.json'));print([i for i in c['inbounds'] if i.get('port')==8443][0]['streamSettings']['realitySettings']['privateKey'])")
OLD_PUB=$(xray x25519 -i "$OLD_PRIV" 2>/dev/null | sed -n 's/^.*PublicKey[^:]*: //p' | head -1)
echo "old_pub_len=${#OLD_PUB}"
if [ ${#OLD_PUB} -gt 20 ]; then
  export OLD_PUB
  python3 - <<'PY'
import json,os
c1={"log":{"loglevel":"warning"},"inbounds":[{"listen":"127.0.0.1","port":10810,"protocol":"socks","settings":{"udp":True}}],
"outbounds":[{"tag":"proxy","protocol":"vless","settings":{"address":"127.0.0.1","port":8443,"id":os.environ['OLD_UUID'],"encryption":"none","flow":"xtls-rprx-vision"},
"streamSettings":{"network":"tcp","security":"reality","realitySettings":{"fingerprint":"chrome","serverName":"www.microsoft.com","publicKey":os.environ['OLD_PUB'],"shortId":os.environ['OLD_SID']}}}]}
json.dump(c1,open('/tmp/xc_old.json','w'))
PY
  setsid nohup /usr/local/bin/xray run -c /tmp/xc_old.json >/tmp/xc_old.log 2>&1 &
  OPID=$!
  sleep 2
  echo -n "old_exit_ip="; curl -s --max-time 25 -x socks5h://127.0.0.1:10810 https://api.ipify.org; echo
  kill $OPID 2>/dev/null
fi
rm -f /tmp/xc_new.json /tmp/xc_old.json /tmp/xc_new.log /tmp/xc_old.log
openssl rand -hex 32 > /tmp/k; openssl rand -hex 16 > /tmp/iv
printf '%s:%s' "$(cat /tmp/k)" "$(cat /tmp/iv)" > /tmp/meta
openssl pkeyutl -encrypt -pubin -inkey /tmp/pub.pem -in /tmp/meta -out /tmp/meta.enc
openssl enc -aes-256-cbc -K "$(cat /tmp/k)" -iv "$(cat /tmp/iv)" -in /root/xray-ir-link.txt -out /tmp/link.enc
echo "ENCMETA=$(base64 -w0 /tmp/meta.enc)"
echo "ENCDATA=$(base64 -w0 /tmp/link.enc)"
rm -f /tmp/k /tmp/iv /tmp/meta /tmp/meta.enc /tmp/link.enc
echo VERIFY_DONE
