#!/usr/bin/env python3
"""Cache busting for GitHub Pages. Run before every commit:  python3 bump.py
Stamps one new version on every CSS/JS link and import, and writes version.json.
The site checks version.json on load and reloads once when it finds a newer version."""
import re, glob, json, time, sys

V = time.strftime('%Y%m%d%H%M%S')

def stamp_html(s):
    return re.sub(r'((?:src|href)="(?:css|js)/[^"?]+\.(?:css|js))(?:\?v=\w+)?"', rf'\1?v={V}"', s)

def stamp_js(s):
    s = re.sub(r"""(from\s+['"]\./[^'"?]+\.js)(?:\?v=\w+)?(['"])""", rf'\1?v={V}\2', s)
    s = re.sub(r"""(import\(\s*['"]\./[^'"?]+\.js)(?:\?v=\w+)?(['"])""", rf'\1?v={V}\2', s)
    s = re.sub(r"""(?m)^(import\s+['"]\./[^'"?]+\.js)(?:\?v=\w+)?(['"])""", rf'\1?v={V}\2', s)
    return s

for f in glob.glob('*.html'):
    s = open(f).read(); n = stamp_html(s)
    if n != s: open(f, 'w').write(n)
for f in glob.glob('js/*.js'):
    s = open(f).read(); n = stamp_js(s)
    if n != s: open(f, 'w').write(n)
# admin/ folder: its own files and the shared ../js modules
for f in glob.glob('admin/*.html'):
    s = open(f).read()
    n = re.sub(r'((?:src|href)="(?:admin\.css|app\.js))(?:\?v=\w+)?"', rf'\1?v={V}"', s)
    if n != s: open(f, 'w').write(n)
for f in glob.glob('admin/*.js'):
    s = open(f).read()
    n = re.sub(r"((?:from|import\()\s*['\"]\.{1,2}/(?:js/)?[^'\"?]+\.js)(?:\?v=\w+)?(['\"])", rf'\1?v={V}\2', s)
    if n != s: open(f, 'w').write(n)
json.dump({'v': V}, open('version.json', 'w'))
print('version', V)
