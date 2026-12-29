#!/usr/bin/env bash
cd /opt/mc || exit 1
while true; do
  java -Xms1G -Xmx3G -jar paper.jar nogui >> server.log 2>&1
  sleep 8
done
