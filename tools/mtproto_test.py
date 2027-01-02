#!/usr/bin/env python3
"""MTProto proxy tester — checks Telegram MTProto proxies and prints the working ones.

How a proxy is tested:
  1. TCP connect to server:port  (dead if this fails)
  2. For fake-TLS proxies (secret starts with "ee"/"dd") send a TLS ClientHello and
     read the server hello; the proxy must answer with a TLS ServerHello.
  3. For plain proxies (secret 16 bytes hex / base64) send a few random bytes and
     expect the proxy to keep the socket open (Telegram's MTProxy answers with a
     small frame or hands the stream to a DC).

Output: working proxies as t.me links, one per line, plus a summary on stderr.
Usage:  python3 mtproto_test.py [--in list.txt] [--out working.txt] [--timeout 4]
Sources are fetched when no --in file is given.
"""
import argparse
import base64
import os
import socket
import ssl
import struct
import sys
import time
import urllib.request

SOURCES = [
    "https://suryadev-sm.github.io/free-mtproto-proxy-list/proxies.txt",
]


def fetch_sources():
    links = []
    for url in SOURCES:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "mtproto-test/1.0"})
            with urllib.request.urlopen(req, timeout=15) as r:
                for line in r.read().decode("utf-8", "replace").splitlines():
                    line = line.strip()
                    if "t.me/proxy?" in line:
                        links.append(line)
        except Exception as e:
            print(f"source failed {url}: {e}", file=sys.stderr)
    return links


def parse_link(link):
    """https://t.me/proxy?server=HOST&port=PORT&secret=SECRET -> (host, port, secret)"""
    try:
        q = link.split("?", 1)[1]
    except IndexError:
        return None
    params = {}
    for part in q.split("&"):
        if "=" in part:
            k, v = part.split("=", 1)
            params[k] = v
    host = params.get("server")
    port = params.get("port")
    secret = params.get("secret")
    if not (host and port and secret):
        return None
    try:
        port = int(port)
    except ValueError:
        return None
    return host, port, secret


def client_hello(sni_host):
    """Minimal TLS 1.2/1.3 ClientHello record."""
    def ext(t, data):
        return struct.pack("!HH", t, len(data)) + data

    server_name = sni_host.encode().rstrip(b".")
    sni = struct.pack("!H", len(server_name) + 3) + b"\x00" + struct.pack("!H", len(server_name)) + server_name
    extensions = (
        ext(0, sni)
        + ext(10, b"\x00\x08\x00\x1d\x00\x17\x00\x18\x00\x19")
        + ext(11, b"\x01\x00")
        + ext(13, b"\x00\x18\x00\x1d\x00\x17\x00\x18\x00\x19\x01\x00\x01\x01")
        + ext(16, b"\x00\x0a\x00\x08\x00\x06\x00\x1d\x00\x17\x00\x1e")
        + ext(43, b"\x00\x05\x00\x04\x03\x04\x03\x03")
        + ext(45, b"\x01\x01")
    )
    body = (
        b"\x03\x03"
        + os.urandom(32)
        + b"\x00"
        + b"\x00\x02\x13\x01"
        + b"\x01\x00"
        + struct.pack("!H", len(extensions))
        + extensions
    )
    hs = b"\x01" + struct.pack("!I", len(body))[1:] + body
    return b"\x16\x03\x01" + struct.pack("!H", len(hs)) + hs


def test_proxy(host, port, secret, timeout=4.0):
    """Return (ok, detail)."""
    try:
        s = socket.create_connection((host, port), timeout=timeout)
    except Exception as e:
        return False, f"tcp: {e}"
    try:
        s.settimeout(timeout)
        lowered = secret.lower()
        if lowered.startswith(("ee", "dd")):
            # fake-TLS: the proxy must answer with a TLS record
            s.sendall(client_hello(host))
            data = s.recv(8)
            if len(data) >= 5 and data[0] in (0x16, 0x17, 0x15):
                return True, "fake-tls ok"
            return False, f"fake-tls: bad reply {data[:4].hex()}"
        else:
            # plain MTProto: send a random-looking packet, proxy should not RST
            s.sendall(os.urandom(64))
            try:
                data = s.recv(16)
            except socket.timeout:
                # no answer is normal: MTProxy waits for the client to send more
                return True, "plain: open"
            if data == b"":
                return False, "plain: closed immediately"
            return True, "plain: replied"
    except Exception as e:
        return False, f"io: {e}"
    finally:
        try:
            s.close()
        except Exception:
            pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="infile")
    ap.add_argument("--out", dest="outfile", default="working.txt")
    ap.add_argument("--timeout", type=float, default=4.0)
    ap.add_argument("--loop", type=float, default=0, help="repeat every N seconds (0 = once)")
    args = ap.parse_args()

    while True:
        if args.infile:
            links = [l.strip() for l in open(args.infile, encoding="utf-8") if l.strip()]
        else:
            links = fetch_sources()

        targets = []
        seen = set()
        for link in links:
            p = parse_link(link)
            if p and (p[0], p[1]) not in seen:
                seen.add((p[0], p[1]))
                targets.append((link, p))

        working = []
        for link, (host, port, secret) in targets:
            ok, detail = test_proxy(host, port, secret, args.timeout)
            mark = "OK  " if ok else "FAIL"
            print(f"{mark} {host}:{port}  {detail}", file=sys.stderr)
            if ok:
                working.append(link)

        with open(args.outfile, "w", encoding="utf-8") as f:
            f.write("\n".join(working) + ("\n" if working else ""))

        print(f"== {len(working)}/{len(targets)} working -> {args.outfile}", file=sys.stderr)
        if not args.loop:
            print("\n".join(working))
            return
        time.sleep(args.loop)


if __name__ == "__main__":
    main()
