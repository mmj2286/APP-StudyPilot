"""Confere os cartões reescritos (tools/out/cards-b/*.json) antes de publicar."""
import glob
import json
import re
import sys
import xml.etree.ElementTree as ET

BAD = re.compile(r'(?<![\w/])(p/|c/|s/|qdo|qto|qq|emb|embs|veloc|vel\.|máx|mín|resist|cert\.?|hab\.?|mov|tbm|pq|obs:|aprox|nº de)(?![\w])', re.I)
summ = {s['id']: s for s in json.load(open('tools/out/summaries.json', encoding='utf-8'))['summaries']}
errors, total = [], 0
for f in sorted(glob.glob('tools/out/cards-b/*.json')):
    d = json.load(open(f, encoding='utf-8'))
    s = summ.get(d['summaryId'])
    if not s:
        errors.append(f'{f}: resumo {d["summaryId"]} não existe'); continue
    secs = {x['id'] for x in s['sections']}
    fronts = set()
    for i, c in enumerate(d['cards']):
        total += 1
        w = f"{f.split('/')[-1]}#{i + 1}"
        if c.get('s') not in secs: errors.append(f'{w}: seção {c.get("s")} inexistente')
        if c.get('t') not in ('qa', 'cloze', 'tf', 'number', 'caso', 'desenho'): errors.append(f'{w}: tipo {c.get("t")}')
        fr, bk = c.get('f', '').strip(), c.get('b', '').strip()
        if not fr or (c['t'] != 'cloze' and not bk): errors.append(f'{w}: frente/verso vazio')
        if c['t'] == 'cloze' and '{{' not in fr: errors.append(f'{w}: lacuna sem {{ }}')
        if c['t'] == 'tf' and not re.match(r'^(Verdadeiro|Falso)', bk): errors.append(f'{w}: V/F sem Verdadeiro/Falso')
        if len(fr) > (480 if c['t'] == 'caso' else 300): errors.append(f'{w}: frente longa ({len(fr)})')
        if len(c.get('m', '')) > 280: errors.append(f'{w}: mnemônico longo')
        if c['t'] == 'desenho' and not c.get('v'): errors.append(f'{w}: esboço sem esquema (v)')
        if c.get('v'):
            v = c['v']
            if not v.startswith('<svg') or len(v) > 8000: errors.append(f'{w}: esquema deve ser <svg> com até 8 KB')
            try: ET.fromstring(v)
            except ET.ParseError as ex: errors.append(f'{w}: SVG inválido ({ex})')
            if re.search(r'<script|on\w+=|href', v): errors.append(f'{w}: SVG com script/link')
        if len(bk) > 260: errors.append(f'{w}: verso longo ({len(bk)})')
        for txt in (fr, bk, c.get('e', ''), c.get('m', '')):
            m = BAD.search(txt)
            if m: errors.append(f'{w}: abreviatura "{m.group(0)}" → {txt[:80]}')
        if fr.lower() in fronts: errors.append(f'{w}: frente repetida')
        fronts.add(fr.lower())
print(f'{total} cartões verificados')
for e in errors: print(' -', e)
sys.exit(1 if errors else 0)
