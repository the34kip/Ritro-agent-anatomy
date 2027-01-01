#!/usr/bin/env python3
import os,time,json,threading,urllib.parse
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
PORT=int(os.environ.get("TOKEN_PORT","8907"))
TP=os.environ.get("TOKEN_PATH","/root/soroush-bot-token.txt")
TTL=int(os.environ.get("TOKEN_TTL","7200"))
START=float(os.environ.get("TOKEN_START") or time.time())
W='<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>RitroHub</title><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#101920;font-family:Tahoma,sans-serif"><div style="width:100%;max-width:420px;background:#eaeaea;color:#111;border:3px solid #000;padding:22px">@@</div>'
FORM='<h1 style="font-size:18px;margin:0 0 8px">توکن ربات سروش</h1><p style="font-size:13px;line-height:1.8;margin:0 0 14px">توکن رو اینجا بذار و ذخیره کن. این صفحه فقط یک بار کار میکنه و تا ۲ ساعت دیگه بسته میشه.</p><form method="post" action=""><input name="token" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="width:100%;box-sizing:border-box;padding:12px;font-size:15px;border:2px solid #000;direction:ltr"><button style="margin-top:12px;width:100%;padding:12px;font-size:15px;font-weight:bold;background:#000;color:#fff;border:0">ذخیره</button></form>'
DONE=W.replace('@@','<b style="font-size:20px">ذخیره شد ✅</b><p style="font-size:14px">میتونی این صفحه رو ببندی.</p>')
SAVED=W.replace('@@','این صفحه قبلا استفاده شده.')
EXP=W.replace('@@','این صفحه منقضی شده.')
BAD=W.replace('@@','توکن درست نیست، دوباره امتحان کن.')
PAGE=W.replace('@@',FORM)
def clean(r):
    t=(r or "").strip()
    if not (10<=len(t)<=300) or any(ord(c)<=32 or ord(c)>=127 for c in t): return None
    return t
class H(BaseHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*a): pass
    def _s(self,c,b):
        d=b.encode(); self.send_response(c)
        self.send_header("Content-Type","text/html; charset=utf-8")
        self.send_header("Content-Length",str(len(d)))
        self.send_header("Cache-Control","no-store"); self.send_header("X-Frame-Options","DENY")
        self.send_header("Referrer-Policy","no-referrer"); self.send_header("X-Robots-Tag","noindex, nofollow")
        self.end_headers(); self.wfile.write(d)
    def _st(self):
        if os.path.exists(TP): return 410,SAVED
        if time.time()-START>TTL: return 410,EXP
        return 0,None
    def do_GET(self):
        c,b=self._st()
        if c: self._s(c,b)
        else: self._s(200,PAGE)
    def do_POST(self):
        c,b=self._st()
        if c: self._s(c,b); return
        try: n=int(self.headers.get("Content-Length") or 0)
        except ValueError: n=0
        if n<=0 or n>4096: self._s(400,BAD); return
        raw=self.rfile.read(n).decode("utf-8","replace")
        ct=(self.headers.get("Content-Type") or "").lower()
        if "x-www-form-urlencoded" in ct:
            q=urllib.parse.parse_qs(raw); tok=(q.get("token") or [""])[0]
        elif "json" in ct:
            try: tok=str(json.loads(raw).get("token") or "")
            except Exception: tok=""
        else: tok=raw
        t=clean(tok)
        if not t: self._s(400,BAD); return
        try: fd=os.open(TP,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        except FileExistsError: self._s(410,SAVED); return
        with os.fdopen(fd,"w") as f: f.write(t+"\n")
        os.chmod(TP,0o600)
        self._s(200,DONE)
def watcher():
    while True:
        time.sleep(20)
        if time.time()-START>TTL+300: os._exit(0)
threading.Thread(target=watcher,daemon=True).start()
ThreadingHTTPServer(("127.0.0.1",PORT),H).serve_forever()
