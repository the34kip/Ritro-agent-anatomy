#!/usr/bin/env bash
set -u
TS=$(date -u +%Y%m%d-%H%M%S)
echo "TS=$TS"
cp -a /opt/mc/server.properties /opt/mc/server.properties.bak-$TS
cp -a /opt/mc/plugins/AuthMe/config.yml /opt/mc/plugins/AuthMe/config.yml.bak-$TS
cp -a /opt/mc/run.sh /opt/mc/run.sh.bak-$TS

python3 - <<'PY'
p='/opt/mc/server.properties'
txt=open(p,encoding='utf-8').read()
ls=txt.split(chr(10))
out=[]
for l in ls:
    if l.startswith('view-distance='):
        l='view-distance=3'
    elif l.startswith('simulation-distance='):
        l='simulation-distance=2'
    out.append(l)
open(p,'w',encoding='utf-8').write(chr(10).join(out))

q='/opt/mc/plugins/AuthMe/config.yml'
ls=open(q,encoding='utf-8').read().split(chr(10))
idx=None
for i,l in enumerate(ls):
    if l.strip()=='geoIpDatabase:':
        idx=i; break
changed=0
if idx is not None:
    base=len(ls[idx])-len(ls[idx].lstrip())
    for j in range(idx+1, min(len(ls), idx+40)):
        s=ls[j]
        if not s.strip() or s.strip().startswith('#'):
            continue
        ind=len(s)-len(s.lstrip())
        if ind<=base:
            break
        if s.strip()=='enabled: true':
            ls[j]=s.replace('enabled: true','enabled: false',1)
            changed+=1
open(q,'w',encoding='utf-8').write(chr(10).join(ls))
print('geoIp updated lines:', changed, 'idx', idx)

r='''#!/usr/bin/env bash
cd /opt/mc || exit 1
while true; do
  java -Xms1G -Xmx3G -XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200 -XX:+UnlockExperimentalVMOptions -XX:+DisableExplicitGC -XX:+AlwaysPreTouch -XX:G1NewSizePercent=30 -XX:G1MaxNewSizePercent=40 -XX:G1HeapRegionSize=8M -XX:G1ReservePercent=20 -XX:G1HeapWastePercent=5 -XX:G1MixedGCCountTarget=4 -XX:InitiatingHeapOccupancyPercent=15 -XX:G1MixedGCLiveThresholdPercent=90 -XX:G1RSetUpdatingPauseTimePercent=5 -XX:SurvivorRatio=32 -XX:+PerfDisableSharedMem -XX:MaxTenuringThreshold=1 -Dusing.aikars.flags=https://mcflags.emc.gs -Daikars.new.flags=true -jar paper.jar nogui >> server.log 2>&1
  sleep 8
done
'''
open('/opt/mc/run.sh','w',encoding='utf-8').write(r)
PY

chmod +x /opt/mc/run.sh
bash -n /opt/mc/run.sh && echo "run.sh syntax OK"

rm -f /opt/mc/plugins/Chunky-Bukkit-1.4.40.jar
rm -rf /opt/mc/plugins/Chunky
echo "== files after edit =="
grep -nE '^(view-distance|simulation-distance|max-players)=' /opt/mc/server.properties
sed -n '477,482p' /opt/mc/plugins/AuthMe/config.yml
grep -n 'maxRegPerIp' /opt/mc/plugins/AuthMe/config.yml
ls /opt/mc/plugins

echo "== stop old loop and java =="
JP=$(ps -eo pid,comm,args | awk '$2=="java" && /paper[.]jar nogui/ {print $1}' | head -1)
PP=$(awk '{print $4}' /proc/$JP/stat)
echo "java=$JP parent=$PP ($(tr '\0' ' ' < /proc/$PP/cmdline))"
kill -TERM $PP
kill -TERM $JP
for i in $(seq 1 90); do
  if ! ps -p $JP >/dev/null 2>&1; then echo "old java exited after ${i}s"; break; fi
  sleep 1
done
if ps -p $JP >/dev/null 2>&1; then echo "old java STILL alive, SIGKILL"; kill -KILL $JP; sleep 2; fi

echo "== start new loop =="
cd /opt/mc
setsid nohup bash /opt/mc/run.sh >/dev/null 2>&1 < /dev/null &
sleep 1
NEW=""
for i in $(seq 1 40); do
  NEW=$(ps -eo pid,comm,args | awk '$2=="java" && /paper[.]jar nogui/ {print $1}' | head -1)
  if [ -n "$NEW" ]; then echo "new java pid=$NEW after ${i}s"; break; fi
  sleep 1
done
echo "== new process args =="
ps -o pid,ppid,args -p $NEW 2>/dev/null
ps -eo pid,ppid,comm,args | grep '[r]un.sh'
echo "== run.sh content =="
cat /opt/mc/run.sh
echo "== tail server.log =="
tail -5 /opt/mc/server.log
