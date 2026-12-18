"""
Arruma a estrutura das listas e subtítulos do HTML dos resumos (TD-42), sem mudar texto nem seções:
 1. Parágrafos com marcador digitado à mão ("• ", "- ", "– ") viram itens de lista de verdade;
    uma lista logo depois de um desses parágrafos passa a ser sublista dele; outro marcador na mesma
    sequência vira o nível de baixo.
 2. Item terminado em ":" (sem sublista) recebe como sublista os itens seguintes da mesma lista,
    até o próximo item terminado em ":" (que vira irmão) ou o fim da lista.
 3. Parágrafo curto todo sublinhado (subtítulo do Word) vira <h3>.
 4. Parágrafos vazios saem.
É idempotente: rodar de novo não muda nada.
Uso como biblioteca: format_html(html) -> html. Como programa: ver apply_summary_format.ts.
"""
import copy
import re
import sys
import json
from lxml import html as LH
from lxml import etree

MARK = re.compile(r'^\s*([•\-–▪·])\s+')
LIST = ('ul', 'ol')


def text_of(el):
    return LH.tostring(el, encoding='unicode', method='text') if el is not None else ''


def own_text(li):
    """Texto do item sem as sublistas."""
    parts = [li.text or '']
    for c in li:
        if c.tag not in LIST:
            parts.append(text_of(c))
        parts.append(c.tail or '')
    return ''.join(parts)


def strip_marker(p):
    """Tira o marcador do início do parágrafo (pode estar dentro de <strong>/<span>). Devolve o marcador."""
    node = p
    while True:
        t = node.text or ''
        if t.strip():
            m = MARK.match(t)
            if not m:
                return None
            node.text = t[m.end():]
            # elemento que ficou vazio (ex.: <strong>- </strong>) some, preservando o tail
            cur = node
            while cur is not p and not (cur.text or '').strip() and len(cur) == 0:
                parent = cur.getparent()
                tail = cur.tail or ''
                prev = cur.getprevious()
                if prev is not None:
                    prev.tail = (prev.tail or '') + tail
                else:
                    parent.text = (parent.text or '') + tail
                parent.remove(cur)
                cur = parent
            if p.text:
                p.text = p.text.lstrip()
            return m.group(1)
        kids = [c for c in node]
        if not kids:
            return None
        node = kids[0]


def is_marker_p(el):
    return el.tag == 'p' and 'c' not in (el.get('class') or '').split() and MARK.match(text_of(el)) is not None


def p_to_li(p):
    li = p.makeelement('li', {})
    li.text = p.text
    for c in list(p):
        li.append(c)
    return li


def manual_bullets(root):
    kids = list(root)
    i = 0
    while i < len(kids):
        el = kids[i]
        if not is_marker_p(el):
            i += 1
            continue
        # sequência: parágrafos com marcador, com listas reais intercaladas (viram sublistas)
        run = []
        j = i
        while j < len(kids) and (is_marker_p(kids[j]) or (kids[j].tag in LIST and run)):
            run.append(kids[j])
            j += 1
        outer = root.makeelement('ul', {})
        first_mark = None
        cur_li = None      # último item de nível 1
        sub = None         # sublista de nível 2 aberta
        sub_li = None
        for el2 in run:
            if el2.tag in LIST:
                target = sub_li if sub_li is not None else cur_li
                target.append(el2)
                continue
            mk = strip_marker(el2)
            mk = '-' if mk in ('-', '–') else '•'
            first_mark = first_mark or mk
            li = p_to_li(el2)
            li.tail = None
            if mk == first_mark or cur_li is None:
                outer.append(li)
                cur_li, sub, sub_li = li, None, None
            else:
                if sub is None:
                    sub = cur_li.makeelement('ul', {})
                    cur_li.append(sub)
                sub.append(li)
                sub_li = li
        tail = run[-1].tail
        root.insert(root.index(run[0]), outer)
        for el2 in run:
            if el2.getparent() is root:
                root.remove(el2)
        outer.tail = tail
        kids = list(root)
        i = kids.index(outer) + 1


def colon_items(root):
    for lst in list(root.iter(*LIST)):
        lis = [c for c in lst if c.tag == 'li']
        k = 0
        while k < len(lis):
            li = lis[k]
            has_sub = any(c.tag in LIST for c in li)
            if not has_sub and own_text(li).strip().endswith(':') and k + 1 < len(lis):
                kids = []
                m = k + 1
                while m < len(lis) and not own_text(lis[m]).strip().endswith(':'):
                    kids.append(lis[m])
                    m += 1
                if kids:
                    sub = li.makeelement(lst.tag, {})
                    li.append(sub)
                    for x in kids:
                        lst.remove(x)
                        sub.append(x)
                lis = [c for c in lst if c.tag == 'li']
                k = lis.index(li) + 1
            else:
                k += 1


def underlined_headings(root):
    for p in list(root.findall('p')):
        txt = text_of(p).strip()
        if not txt or len(txt) > 140 or 'c' in (p.get('class') or '').split():
            continue
        under = ''.join(text_of(u) for u in p.iter('u')).strip()
        # todo o texto relevante sublinhado (★ e ":" podem ficar de fora)
        rest = re.sub(r'[\s★:–\-]', '', txt.replace(under, '', 1)) if under else txt
        if under and len(rest) <= 2:
            p.tag = 'h3'
            p.attrib.clear()
            for u in list(p.iter('u')):
                u.drop_tag()


def drop_empty(root):
    for p in list(root.iter('p')):
        if not text_of(p).strip() and not len(p.xpath('.//img|.//*[@data-asset]')):
            p.drop_tree()


def format_html(h: str) -> str:
    if not h.strip():
        return h
    root = LH.fragment_fromstring(h, create_parent='div')
    drop_empty(root)
    for box in [root, *[e for e in root.iter('div', 'td', 'th') if e is not root]]:
        manual_bullets(box)
    colon_items(root)
    underlined_headings(root)
    out = (root.text or '') + ''.join(LH.tostring(c, encoding='unicode') for c in root)
    return out


if __name__ == '__main__':
    # entrada: JSON {summaryId: {sectionId: html}} → saída: só as seções que mudaram
    data = json.load(sys.stdin)
    out = {}
    for sid, secs in data.items():
        for sec, h in secs.items():
            n = format_html(h)
            if n != h:
                out.setdefault(sid, {})[sec] = n
    json.dump(out, sys.stdout, ensure_ascii=False)
