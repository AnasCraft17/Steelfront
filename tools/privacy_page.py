#!/usr/bin/env python3
"""Builds privacy.html (the web page for Google Play) from PRIVACY.md, so the two never differ. Run after editing PRIVACY.md."""
import html, os, re
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
md = open(os.path.join(root, 'PRIVACY.md'), encoding='utf-8').read()

def inline(s):
    s = s.replace('<a name="delete-account"></a>', '')
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'`(.+?)`', r'<code>\1</code>', s)
    return re.sub(r'https://[^\s,)]+', lambda m: f'<a href="{m[0]}">{m[0]}</a>', s)

def body(text, delete_id):
    out, ul = [], False
    for line in text.strip().split('\n'):
        if ul and not line.startswith('- '): out.append('</ul>'); ul = False
        if line.startswith('### '):
            t = line[4:]; i = f' id="{delete_id}"' if re.search('delete it|menghapus', t) else ''
            out.append(f'<h3{i}>{inline(t)}</h3>')
        elif line.startswith('- '):
            if not ul: out.append('<ul>'); ul = True
            out.append(f'<li>{inline(line[2:])}</li>')
        elif line.strip(): out.append(f'<p>{inline(line)}</p>')
    if ul: out.append('</ul>')
    return '\n'.join(out)

head, rest = md.split('\n## English\n'); en, idn = rest.split('\n## Bahasa Indonesia\n')
intro = inline(next(l for l in head.split('\n') if l.startswith('Developer:')))
page = f'''<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kebijakan Privasi Steel Front / Privacy Policy</title>
<meta name="description" content="Kebijakan privasi game Steel Front. Privacy policy of the game Steel Front.">
<!-- made by tools/privacy_page.py from PRIVACY.md: edit that file, not this one -->
<style>
  body {{ margin: 0; background: #0d1210; color: #e8eee6; font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }}
  main {{ max-width: 720px; margin: 0 auto; padding: 32px 20px 64px; }}
  h1 {{ font-size: 30px; line-height: 1.2; margin: 0 0 12px; }}
  h2 {{ font-size: 24px; margin: 48px 0 8px; padding-top: 24px; border-top: 1px solid #2c3a2f; }}
  h3 {{ font-size: 18px; margin: 28px 0 6px; }}
  p {{ margin: 0 0 12px; }} ul {{ margin: 0 0 12px; padding-left: 22px; }} li {{ margin-bottom: 8px; }}
  .meta, code {{ color: #a9b5ab; }} code {{ font-size: .92em; }} a {{ color: #c8d64a; }} a, code {{ overflow-wrap: anywhere; }}
  nav a {{ display: inline-block; padding: 10px 16px 10px 0; }}
</style>
</head>
<body>
<main>
<h1>Steel Front: Kebijakan Privasi / Privacy Policy</h1>
<p class="meta">{intro}</p>
<nav><a href="#id">Bahasa Indonesia</a><a href="#en">English</a></nav>
<section id="id" lang="id">
<h2>Bahasa Indonesia</h2>
{body(idn, 'hapus-akun')}
</section>
<section id="en" lang="en">
<h2>English</h2>
{body(en, 'delete-account')}
</section>
</main>
</body>
</html>
'''
open(os.path.join(root, 'privacy.html'), 'w', encoding='utf-8').write(page)
