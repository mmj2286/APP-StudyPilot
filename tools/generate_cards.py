"""Gera RASCUNHOS de cartões a partir dos resumos convertidos (E4, TD-20). Nada entra na revisão sem validação.

Uso: python tools/generate_cards.py tools/out/summaries.json [tools/out/cards.json]

Regras (simples e previsíveis):
  - número/prazo/percentual em negrito ou cor dentro de uma frase → lacuna ({{...}})
  - rótulo em negrito seguido de ":" → pergunta e resposta ("[Resumo] Rótulo?" → definição)
  - frases com ★ ganham a etiqueta "mudança" e vêm primeiro
  - até MAX_PER_SECTION por seção, sem repetir; tabelas ficam de fora (melhor criar à mão)
"""
import hashlib
import json
import re
import sys
from pathlib import Path

from lxml import html as LH

MAX_PER_SECTION = 5
NUM = re.compile(r'\d')
BULLET = re.compile(r'^[\s\-–•·▪>*]+')


def norm(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def short_title(t):
    t = re.sub(r'\(.*?\)', '', t)
    t = re.sub(r'^(Resumo[_ ]?(Completo|Detalhado)?[_ ]?|Completo_|Guia_)', '', t, flags=re.I)
    t = t.replace('_', ' ')
    t = re.sub(r'^\d+\s*-\s*', '', t)
    return norm(t)[:40].rstrip(' -–')


def leaf_blocks(root):
    """Parágrafos e itens de lista (sem as sublistas), fora de tabelas."""
    for el in root.iter('p', 'li'):
        if any(a.tag == 'table' for a in el.iterancestors()):
            continue
        if el.tag == 'li':
            clone = LH.fromstring(LH.tostring(el))
            for sub in clone.xpath('.//ul|.//ol'):
                sub.getparent().remove(sub)
            yield el, clone
        else:
            yield el, el


def emph_spans(el):
    """Trechos em negrito ou com cor, com o texto exato."""
    out = []
    for e in el.iter('strong', 'span', 'mark', 'u'):
        if e.tag == 'span' and 'color' not in (e.get('style') or ''):
            continue
        t = norm(e.text_content())
        if t:
            out.append(t)
    return out


def cid(*parts):
    return 'g-' + hashlib.sha1('|'.join(parts).encode()).hexdigest()[:14]


def main(src, out):
    data = json.load(open(src, encoding='utf-8'))
    cards, per_item = [], {}
    for s in data['summaries']:
        st = short_title(s['title'])
        item = s['itemCodes'][0]
        for sec in s['sections']:
            if not sec['html'].strip():
                continue
            root = LH.fromstring('<div>' + sec['html'] + '</div>')
            cands = []
            seen = set()
            for el, leaf in leaf_blocks(root):
                text = norm(leaf.text_content())
                star = '★' in text
                text_nostar = norm(text.replace('★', ''))
                clean = BULLET.sub('', text_nostar)
                if len(clean) < 12 or len(clean) > 260:
                    continue
                tags = ['gerado'] + (['mudança'] if star else [])
                # 1) número em destaque → lacuna
                for sp in emph_spans(leaf):
                    sp = norm(sp.replace('★', ''))
                    if not NUM.search(sp) or len(sp) > 28 or sp not in clean:
                        continue
                    if len(sp) < 2 or re.fullmatch(r'#?\d', sp) or sp.startswith('#'):
                        continue
                    front = clean.replace(sp, '{{' + sp + '}}', 1)
                    key = front.lower()
                    if key in seen:
                        continue
                    seen.add(key)
                    cands.append((0 if star else 1, {'type': 'cloze', 'front': front, 'back': sp, 'tags': tags + ['número']}))
                    break
                # 2) rótulo em negrito + ":" → P&R
                m = re.match(r'^(.{2,60}?)\s*:\s*(.{8,220})$', clean)
                first_strong = next(iter(leaf.iter('strong')), None)
                if m and first_strong is not None:
                    label = norm(m.group(1))
                    bold = BULLET.sub('', norm(first_strong.text_content().replace('★', ''))).rstrip(':').strip()
                    if bold and label.startswith(bold[: max(3, min(len(bold), len(label)) - 1)]) and not NUM.fullmatch(label):
                        front = f'[{st}] {label}?'
                        key = front.lower()
                        if key not in seen:
                            seen.add(key)
                            cands.append((0 if star else 2, {'type': 'qa', 'front': front, 'back': norm(m.group(2)), 'tags': tags}))
            cands.sort(key=lambda x: x[0])
            for _, c in cands[:MAX_PER_SECTION]:
                c.update({
                    'id': cid(s['id'], sec['id'], c['front']), 'itemCode': item,
                    'summarySectionId': f"{s['id']}#{sec['id']}",
                    'source': {'itemCode': item, 'locator': f"{s['title']} › {sec['title']}"[:200], 'file': s['file']},
                })
                cards.append(c)
                per_item[item] = per_item.get(item, 0) + 1
    ids = [c['id'] for c in cards]
    assert len(ids) == len(set(ids)), 'ids repetidos'
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(json.dumps({'cards': cards}, ensure_ascii=False), encoding='utf-8')
    kinds = {}
    for c in cards:
        kinds[c['type']] = kinds.get(c['type'], 0) + 1
    print(f'{len(cards)} rascunhos ({kinds}) em {len(per_item)} itens; com ★: {sum("mudança" in c["tags"] for c in cards)}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'tools/out/cards.json')
