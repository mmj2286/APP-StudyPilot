"""Mostra um resumo convertido como texto legível, por seção (para reescrever cartões — E4/B).
Uso: python tools/dump_sections.py <summaryId> [primeira seção] [última seção]   (ex.: sum-normam-311-2026 s01 s05)
"""
import json
import re
import sys
from lxml import html as LH


def to_text(h):
    root = LH.fromstring('<div>' + h + '</div>')
    out = []

    def walk(el, depth=0):
        for c in el:
            tag = c.tag
            if tag in ('ul', 'ol'):
                walk(c, depth + 1)
            elif tag == 'li':
                clone = LH.fromstring(LH.tostring(c))
                for sub in clone.xpath('./ul|./ol'):
                    clone.remove(sub)
                out.append('  ' * depth + '• ' + re.sub(r'\s+', ' ', clone.text_content()).strip())
                for sub in c.xpath('./ul|./ol'):
                    walk(sub, depth + 1)
            elif tag in ('p', 'h3', 'h4'):
                t = re.sub(r'\s+', ' ', c.text_content()).strip()
                if t:
                    out.append(('## ' if tag in ('h3', 'h4') else '') + t)
            elif tag == 'div' and 'tbl' in (c.get('class') or ''):
                for tr in c.iter('tr'):
                    out.append(' | '.join(re.sub(r'\s+', ' ', td.text_content()).strip() for td in tr.iter('td')))
            elif tag == 'div':
                walk(c, depth)
            elif tag == 'img':
                out.append('[figura]')
    walk(root)
    return '\n'.join(out)


data = json.load(open('tools/out/summaries.json', encoding='utf-8'))
sid = sys.argv[1]
s = next(x for x in data['summaries'] if x['id'] == sid)
a = sys.argv[2] if len(sys.argv) > 2 else None
b = sys.argv[3] if len(sys.argv) > 3 else a
print(f"# {s['title']} — itens {s['itemCodes']} — {len(s['sections'])} seções")
for sec in s['sections']:
    if a and not (a <= sec['id'] <= b):
        continue
    print(f"\n=== {sec['id']} · {sec['title']}")
    print(to_text(sec['html']))
