"""Converte os resumos DOCX revisados em HTML seguro por seções + imagens WebP (E3, TD-19).

Uso: python tools/convert_summaries.py "<pasta PROJETO PRATICAGEM 2027>" tools/out/plan-raw.json [tools/out/summaries.json]

- Preserva: títulos, negrito/itálico/sublinhado, cores (vermelho, azul…), realce, listas, tabelas
  (com sombreamento), caixas de texto, imagens e o ★.
- A saída tem conteúdo protegido e fica em tools/out/ (ignorado pelo Git — constituição, art. 9º).
"""
import sys as _sys, os as _os
_sys.path.insert(0, _os.path.dirname(__file__))
from format_summary_html import format_html
import base64
import hashlib
import html
import io
import json
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from lxml import etree
from PIL import Image

NS = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
    'v': 'urn:schemas-microsoft-com:vml',
    'mc': 'http://schemas.openxmlformats.org/markup-compatibility/2006',
    'wps': 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape',
    'm': 'http://schemas.openxmlformats.org/officeDocument/2006/math',
    'rel': 'http://schemas.openxmlformats.org/package/2006/relationships',
}
W = '{%s}' % NS['w']
MAX_W = 1000
WEBP_Q = 70


def q(tag):
    p, t = tag.split(':')
    return '{%s}%s' % (NS[p], t)


def wval(el, name):
    if el is None:
        return None
    c = el.find(q(name))
    if c is None:
        return None
    return c.get(W + 'val', 'true')


def on(v):
    return v is not None and v not in ('0', 'false', 'none')


def rgb(hexs):
    return tuple(int(hexs[i:i + 2], 16) for i in (0, 2, 4))


def keep_color(c, in_table):
    """Mantém cores com significado; ignora preto/cinza escuro (texto normal) e branco fora de tabela."""
    if not c or c.lower() == 'auto' or not re.fullmatch(r'[0-9A-Fa-f]{6}', c):
        return None
    r, g, b = rgb(c)
    chroma = max(r, g, b) - min(r, g, b)
    if chroma < 30 and max(r, g, b) < 0x70:
        return None
    if min(r, g, b) > 0xF0:
        return '#FFFFFF' if in_table else None
    return '#' + c.upper()


def is_dark(c):
    if not c or not re.fullmatch(r'[0-9A-Fa-f]{6}', c):
        return False
    r, g, b = rgb(c)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 110


class Doc:
    def __init__(self, path: Path, assets: dict, report: list):
        self.path = path
        self.z = zipfile.ZipFile(path)
        self.assets = assets
        self.report = report
        self.rels = {}
        try:
            rx = etree.fromstring(self.z.read('word/_rels/document.xml.rels'))
            for r in rx:
                self.rels[r.get('Id')] = r.get('Target')
        except KeyError:
            pass
        self.styles, self.style_size = {}, None
        try:
            sx = etree.fromstring(self.z.read('word/styles.xml'))
            for s in sx.findall(q('w:style')):
                nm = s.find(q('w:name'))
                self.styles[s.get(W + 'styleId')] = (nm.get(W + 'val') if nm is not None else '').lower()
            dsz = sx.find('.//' + q('w:rPrDefault') + '//' + q('w:sz'))
            if dsz is not None:
                self.style_size = int(dsz.get(W + 'val')) / 2
        except KeyError:
            pass
        self.numfmt = {}
        try:
            nx = etree.fromstring(self.z.read('word/numbering.xml'))
            absmap = {}
            for a in nx.findall(q('w:abstractNum')):
                lv = {}
                for l in a.findall(q('w:lvl')):
                    f = l.find(q('w:numFmt'))
                    lv[l.get(W + 'ilvl')] = f.get(W + 'val') if f is not None else 'bullet'
                absmap[a.get(W + 'abstractNumId')] = lv
            for n in nx.findall(q('w:num')):
                a = n.find(q('w:abstractNumId'))
                if a is not None:
                    self.numfmt[n.get(W + 'numId')] = absmap.get(a.get(W + 'val'), {})
        except KeyError:
            pass

    # ---------- imagens ----------
    def image(self, rid):
        target = self.rels.get(rid)
        if not target:
            return ''
        name = 'word/' + target.lstrip('/').replace('word/', '') if not target.startswith('word/') else target
        try:
            data = self.z.read(name)
        except KeyError:
            return ''
        img = None
        try:
            img = Image.open(io.BytesIO(data))
            img.load()
        except Exception:
            img = convert_vector(data, Path(name).suffix or '.emf')
        if img is None:
            self.report.append(f'{self.path.name}: imagem {Path(name).name} não pôde ser convertida (fica só no DOCX).')
            return '<p class="img-missing">[figura disponível no DOCX original]</p>'
        if img.mode not in ('RGB', 'RGBA'):
            img = img.convert('RGBA' if 'A' in img.getbands() or img.mode == 'P' else 'RGB')
        if img.width > MAX_W:
            img = img.resize((MAX_W, round(img.height * MAX_W / img.width)), Image.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, 'WEBP', quality=WEBP_Q, method=6)
        b = buf.getvalue()
        aid = 'img-' + hashlib.sha1(b).hexdigest()[:12]
        if aid not in self.assets:
            self.assets[aid] = {'id': aid, 'mime': 'image/webp', 'width': img.width, 'height': img.height, 'data': base64.b64encode(b).decode()}
        return f'<img data-asset="{aid}" width="{img.width}" height="{img.height}" alt="Figura do resumo">'

    # ---------- texto ----------
    def run_html(self, r, in_table, extras):
        rpr = r.find(q('w:rPr'))
        parts = []
        for c in r:
            tag = etree.QName(c).localname
            if tag == 't':
                parts.append(html.escape(c.text or ''))
            elif tag == 'tab':
                parts.append(' ')
            elif tag in ('br', 'cr'):
                parts.append('<br>')
            elif tag == 'noBreakHyphen':
                parts.append('‑')
            elif tag == 'sym':
                ch = c.get(W + 'char')
                if ch:
                    try:
                        parts.append(html.escape(chr(int(ch, 16) if int(ch, 16) < 0xF000 else int(ch, 16) - 0xF000)))
                    except ValueError:
                        pass
            elif tag in ('drawing', 'pict', 'AlternateContent', 'object'):
                node = c
                if tag == 'AlternateContent':
                    ch = c.find(q('mc:Choice'))
                    node = ch if ch is not None else c.find(q('mc:Fallback'))
                    if node is None:
                        continue
                tb = node.findall('.//' + q('w:txbxContent'))
                if tb:
                    for t in tb:
                        extras.append('<div class="box">' + ''.join(self.blocks_html(list(t), in_table)) + '</div>')
                    continue
                for bl in node.findall('.//' + q('a:blip')):
                    rid = bl.get('{%s}embed' % NS['r'])
                    if rid:
                        extras.append(self.image(rid))
                for im in node.findall('.//' + q('v:imagedata')):
                    rid = im.get('{%s}id' % NS['r'])
                    if rid:
                        extras.append(self.image(rid))
        text = ''.join(parts)
        if not text:
            return '', ''
        fmt = []
        if on(wval(rpr, 'w:b')):
            fmt.append('b')
        if on(wval(rpr, 'w:i')):
            fmt.append('i')
        u = wval(rpr, 'w:u')
        if on(u):
            fmt.append('u')
        if on(wval(rpr, 'w:strike')):
            fmt.append('s')
        va = wval(rpr, 'w:vertAlign')
        if va in ('superscript', 'subscript'):
            fmt.append('sup' if va == 'superscript' else 'sub')
        color = keep_color(rpr.find(q('w:color')).get(W + 'val') if rpr is not None and rpr.find(q('w:color')) is not None else None, in_table)
        hl = wval(rpr, 'w:highlight')
        key = (tuple(fmt), color, hl if on(hl) else None)
        return text, key

    def inline(self, p, in_table):
        """HTML dos runs de um parágrafo (agrupando trechos com a mesma formatação)."""
        extras, segs = [], []

        def walk(node):
            for c in node:
                tag = etree.QName(c).localname
                if tag == 'r':
                    t, k = self.run_html(c, in_table, extras)
                    if t:
                        segs.append([t, k])
                elif tag in ('hyperlink', 'ins', 'smartTag', 'fldSimple', 'customXml', 'bdo', 'dir'):
                    walk(c)
                elif tag == 'sdt':
                    sc = c.find(q('w:sdtContent'))
                    if sc is not None:
                        walk(sc)
                elif tag in ('oMath', 'oMathPara'):
                    segs.append([html.escape(''.join(c.itertext())), ((), None, None)])
        walk(p)
        merged = []
        for t, k in segs:
            if merged and merged[-1][1] == k:
                merged[-1][0] += t
            else:
                merged.append([t, k])
        out = []
        for t, (fmt, color, hl) in merged:
            s = t
            for f in fmt:
                tag = {'b': 'strong', 'i': 'em', 'u': 'u', 's': 's', 'sup': 'sup', 'sub': 'sub'}[f]
                s = f'<{tag}>{s}</{tag}>'
            if color:
                s = f'<span style="color:{color}">{s}</span>'
            if hl:
                s = f'<mark class="hl-{hl.lower()}">{s}</mark>'
            out.append(s)
        return ''.join(out), extras

    def para_info(self, p, in_table=False):
        ppr = p.find(q('w:pPr'))
        sid = wval(ppr, 'w:pStyle')
        sname = self.styles.get(sid, (sid or '').lower())
        num = ppr.find(q('w:numPr')) if ppr is not None else None
        numid = ilvl = None
        if num is not None:
            n = num.find(q('w:numId'))
            l = num.find(q('w:ilvl'))
            numid = n.get(W + 'val') if n is not None else None
            ilvl = int(l.get(W + 'val')) if l is not None else 0
            if numid == '0':
                numid = None
        shd = ppr.find(q('w:shd')) if ppr is not None else None
        fill = shd.get(W + 'fill') if shd is not None else None
        jc = wval(ppr, 'w:jc')
        h, extras = self.inline(p, in_table or is_dark(fill))
        text = ''.join(t.text or '' for t in p.iter(q('w:t'))).strip()
        runs = [r for r in p.iter(q('w:r')) if ''.join(t.text or '' for t in r.iter(q('w:t'))).strip()]
        allbold = bool(runs) and all(on(wval(r.find(q('w:rPr')), 'w:b')) for r in runs)
        sizes = []
        for r in runs:
            rp = r.find(q('w:rPr'))
            sz = rp.find(q('w:sz')) if rp is not None else None
            if sz is not None:
                sizes.append(int(sz.get(W + 'val')) / 2)
        return {
            'style': sname, 'numid': numid, 'ilvl': ilvl, 'fill': fill, 'jc': jc, 'html': h, 'extras': extras,
            'text': text, 'allbold': allbold, 'size': max(sizes) if sizes else None,
        }

    def heading_level(self, info, base_size):
        s, t = info['style'], info['text']
        if not t or len(t) > 110:
            return 0
        if info.get('forceHeading'):
            return 2 if re.match(r'^\d+(\.\d+)+', t) else 1
        if s in ('title',) or s.startswith('heading 1') or s == 'heading1':
            return 1
        if s.startswith('heading 2') or s == 'heading2':
            return 2
        if s.startswith('heading 3') or s.startswith('heading'):
            return 3
        if info['numid'] or not info['allbold'] or t[0] in '-•–·▪*>' and not t.startswith('>>'):
            if not (info['allbold'] and t.startswith('>>')):
                return 0
        if t.startswith('>>'):
            return 2
        if re.search(r'[=×÷√∑]|\d\s*/\s*\d', t):
            return 0
        if is_dark(info['fill']):
            return 1
        letters = [c for c in t if c.isalpha()]
        upper = letters and sum(c.isupper() for c in letters) / len(letters) > 0.75 and len(letters) >= 4
        big = info['size'] and base_size and info['size'] >= base_size + 1.5
        if re.match(r'^(CAP(ÍTULO|ITULO)?|PARTE|ANEXO|SEÇÃO|SECAO|TÍTULO|TITULO|MÓDULO|MODULO|UNIDADE)\b', t, re.I) or upper or big:
            return 1
        if re.match(r'^\d+(\.\d+)+\.?\s+\S', t):
            return 2
        if re.match(r'^\d+[.)]\s+\S', t):
            return 1
        return 0

    # ---------- blocos ----------
    def blocks_html(self, elements, in_table):
        """Converte uma sequência de elementos (p/tbl) em HTML simples (usado em células e caixas)."""
        out, items = [], []
        for el in elements:
            tag = etree.QName(el).localname
            if tag == 'p':
                info = self.para_info(el, in_table)
                items.append(('p', info))
            elif tag == 'tbl':
                items.append(('tbl', self.table(el)))
            elif tag == 'sdt':
                sc = el.find(q('w:sdtContent'))
                if sc is not None:
                    out.extend(self.blocks_html(list(sc), in_table))
        return self.render_items(items, base_size=None, heading=False)

    def banner(self, tbl):
        """Tabela de 1 célula cujo 1º parágrafo é um título curto em negrito = faixa de título.
        Retorna (info do título, HTML do restante da célula) ou None."""
        cells = tbl.findall('.//' + q('w:tc'))
        if len(cells) != 1 or cells[0].find('.//' + q('w:tbl')) is not None:
            return None
        ps = [p for p in cells[0].findall(q('w:p')) if ''.join(t.text or '' for t in p.iter(q('w:t'))).strip()]
        if not ps:
            return None
        info = self.para_info(ps[0], in_table=True)
        tcpr = cells[0].find(q('w:tcPr'))
        shd = tcpr.find(q('w:shd')) if tcpr is not None else None
        if shd is not None and shd.get(W + 'fill'):
            info['fill'] = shd.get(W + 'fill')
        if not info['allbold'] or len(info['text']) > 110:
            return None
        chapter = re.match(r'^(CHAPTER|CAP(ÍTULO|ITULO)?\.?|PARTE|PART|MÓDULO|MODULO|ANEXO|APÊNDICE|APENDICE)\b', info['text'], re.I)
        if len(ps) > 1 and not (chapter or is_dark(info['fill'])):
            return None
        rest = ''.join(self.render_items([('p', self.para_info(p, in_table=False)) for p in ps[1:]], None))
        return info, rest

    def table(self, tbl):
        rows = tbl.findall(q('w:tr'))
        grid = []
        for tr in rows:
            row = []
            for tc in tr.findall(q('w:tc')):
                tcpr = tc.find(q('w:tcPr'))
                span = int(wval(tcpr, 'w:gridSpan') or 1) if tcpr is not None and tcpr.find(q('w:gridSpan')) is not None else 1
                vm = tcpr.find(q('w:vMerge')) if tcpr is not None else None
                vmerge = None if vm is None else (vm.get(W + 'val') or 'continue')
                shd = tcpr.find(q('w:shd')) if tcpr is not None else None
                fill = shd.get(W + 'fill') if shd is not None else None
                row.append({'tc': tc, 'span': span, 'vmerge': vmerge, 'fill': fill, 'rowspan': 1})
            grid.append(row)
        # rowspan
        for ri, row in enumerate(grid):
            col = 0
            for cell in row:
                cell['col'] = col
                col += cell['span']
        for ri, row in enumerate(grid):
            for cell in row:
                if cell['vmerge'] == 'restart':
                    k = ri + 1
                    while k < len(grid):
                        nxt = next((c for c in grid[k] if c['col'] == cell['col']), None)
                        if nxt and nxt['vmerge'] == 'continue':
                            cell['rowspan'] += 1
                            nxt['skip'] = True
                            k += 1
                        else:
                            break
        out = ['<div class="tbl"><table>']
        for row in grid:
            out.append('<tr>')
            for cell in row:
                if cell.get('skip'):
                    continue
                attrs = ''
                if cell['span'] > 1:
                    attrs += f' colspan="{cell["span"]}"'
                if cell['rowspan'] > 1:
                    attrs += f' rowspan="{cell["rowspan"]}"'
                f = cell['fill']
                if f and re.fullmatch(r'[0-9A-Fa-f]{6}', f) and f.upper() not in ('FFFFFF', 'AUTO'):
                    attrs += f' style="background-color:#{f.upper()}{";color:#FFFFFF" if is_dark(f) else ""}"'
                inner = ''.join(self.blocks_html(list(cell['tc']), in_table=True))
                out.append(f'<td{attrs}>{inner}</td>')
            out.append('</tr>')
        out.append('</table></div>')
        return ''.join(out)

    def render_items(self, items, base_size, heading=True):
        """Agrupa listas (numPr) e devolve HTML; se heading=True, devolve blocos com nível de título."""
        out = []
        stack = []  # [(tag, ilvl)]

        def close_to(level):
            while stack and stack[-1][1] >= level:
                out.append('</li></%s>' % stack.pop()[0])

        for kind, info in items:
            if kind == 'tbl':
                close_to(0)
                out.append(info)
                continue
            if info['numid'] is not None:
                lvl = info['ilvl'] or 0
                fmt = self.numfmt.get(info['numid'], {}).get(str(lvl), 'bullet')
                tag = 'ul' if fmt in ('bullet', 'none') else 'ol'
                while stack and stack[-1][1] > lvl:
                    out.append('</li></%s>' % stack.pop()[0])
                if stack and stack[-1][1] == lvl:
                    if stack[-1][0] != tag:
                        out.append('</li></%s>' % stack.pop()[0])
                        out.append(f'<{tag}><li>')
                        stack.append((tag, lvl))
                    else:
                        out.append('</li><li>')
                else:
                    out.append(f'<{tag}><li>')
                    stack.append((tag, lvl))
                out.append(info['html'] + ''.join(info['extras']))
                continue
            close_to(0)
            if not info['html'] and not info['extras']:
                continue
            cls = ' class="c"' if info['jc'] == 'center' else ''
            if info['html']:
                out.append(f'<p{cls}>{info["html"]}</p>')
            out.extend(info['extras'])
        close_to(0)
        return out

    def convert(self):
        root = etree.fromstring(self.z.read('word/document.xml'))
        body = root.find(q('w:body'))
        elements = []

        def flat(node):
            for el in node:
                t = etree.QName(el).localname
                if t == 'sdt':
                    sc = el.find(q('w:sdtContent'))
                    if sc is not None:
                        flat(sc)
                elif t in ('p', 'tbl'):
                    elements.append(el)
        flat(body)
        infos = []
        for el in elements:
            if etree.QName(el).localname == 'p':
                infos.append(('p', self.para_info(el)))
                continue
            banner = self.banner(el)
            if banner:
                infos.append(('p', dict(banner[0], forceHeading=True)))
                if banner[1]:
                    infos.append(('tbl', f'<p class="sub">{banner[1]}</p>' if '<p' not in banner[1] else banner[1]))
            else:
                infos.append(('tbl', self.table(el)))
        sizes = [i['size'] for k, i in infos if k == 'p' and i['size']]
        base = sorted(sizes)[len(sizes) // 2] if sizes else self.style_size
        levels = [self.heading_level(i, base) if k == 'p' else 0 for k, i in infos]
        # nível de corte das seções: o mais alto que gera ≥ 2 seções
        split = 1 if levels.count(1) >= 2 else 2 if levels.count(2) >= 2 else 1 if levels.count(1) == 1 else 0
        sections, cur = [], {'title': None, 'items': [], 'level': split or 1}
        for (k, i), lv in zip(infos, levels):
            if split and lv and lv <= split:
                if cur['items'] or cur['title']:
                    sections.append(cur)
                cur = {'title': i['text'], 'items': [], 'level': lv}
                continue
            if lv:
                i = dict(i, heading=lv)
            cur['items'].append((k, i))
        sections.append(cur)
        result = []
        for n, s in enumerate(sections):
            parts, buf = [], []
            for k, i in s['items']:
                if k == 'p' and i.get('heading'):
                    parts.extend(self.render_items(buf, base))
                    buf = []
                    tag = 'h3' if i['heading'] <= 2 else 'h4'
                    parts.append(f'<{tag}>{i["html"]}</{tag}>')
                else:
                    buf.append((k, i))
            parts.extend(self.render_items(buf, base))
            body_html = format_html(''.join(parts))  # listas e subtítulos arrumados (TD-42)
            text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', body_html))).strip()
            if not text and not s['title'] and 'data-asset' not in body_html:
                continue
            title = s['title'] or ('Introdução' if n == 0 else f'Parte {n + 1}')
            words = len(text.split())
            result.append({'title': title[:160], 'level': s['level'], 'html': body_html, 'text': text, 'minutes': max(1, round(words / 120))})
        # título sem conteúdo (ex.: "CAPÍTULO 2" seguido de "DOS PRÁTICOS") junta-se ao seguinte
        merged = []
        for sct in result:
            if merged and not merged[-1]['text'] and 'data-asset' not in merged[-1]['html']:
                prev = merged.pop()
                sct = dict(sct, title=f"{prev['title']} — {sct['title']}"[:160], html=prev['html'] + sct['html'])
            merged.append(sct)
        result = merged
        if len(result) > 1 and result[0]['title'] == 'Introdução' and len(result[0]['text']) < 400:
            result[1]['html'] = result[0]['html'] + result[1]['html']
            result[1]['text'] = (result[0]['text'] + ' ' + result[1]['text']).strip()
            result = result[1:]
        for k, s in enumerate(result):
            s['id'] = f's{k + 1:02d}'
        return result


_vec_cache = {}


def convert_vector(data, suffix):
    """EMF/WMF → PNG via LibreOffice (headless)."""
    key = hashlib.sha1(data).hexdigest()
    if key in _vec_cache:
        return _vec_cache[key]
    img = None
    with tempfile.TemporaryDirectory() as d:
        src = Path(d) / f'img{suffix if suffix in (".emf", ".wmf") else ".emf"}'
        src.write_bytes(data)
        try:
            subprocess.run(['soffice', '--headless', '--convert-to', 'png', '--outdir', d, str(src)], capture_output=True, timeout=90)
            out = Path(d) / 'img.png'
            if out.exists():
                img = Image.open(out)
                img.load()
        except Exception:
            img = None
    _vec_cache[key] = img
    return img


def summary_paths(text):
    """Caminhos de .docx citados na planilha (nomes podem conter '+'; separadores: ';' e ' + ')."""
    out = []
    for piece in re.findall(r'[^;]*?\.docx', text or '', re.I):
        m = re.search(r'0\d_[^/;]+/resumos/.*$', piece)
        piece = m.group(0) if m else re.sub(r'^[\s+;–-]*', '', piece)
        out.append(piece.strip())
    return out


def slug(s):
    s = re.sub(r'\.docx$', '', s, flags=re.I)
    s = re.sub(r'[^A-Za-z0-9]+', '-', s.encode('ascii', 'ignore').decode()).strip('-').lower()
    return s[:60]


def main(root: str, raw_path: str, out: str):
    root = Path(root)
    raw = json.load(open(raw_path, encoding='utf-8'))
    files_all = sorted(f.relative_to(root).as_posix() for f in root.glob('0[1-7]_*/resumos/*.docx') if not f.name.startswith('~$'))
    by_name = {Path(f).name: f for f in files_all}
    file_items, missing = {}, []
    for r in raw['mapeamento']:
        code = f"{r['materia']}-{r['num']}"
        for pth in summary_paths(r.get('resumoExistente')):
            rel = pth if pth in files_all else by_name.get(Path(pth).name)
            if rel:
                if code not in file_items.setdefault(rel, []):
                    file_items[rel].append(code)
            else:
                missing.append(f'{code}: {pth}')
    report, assets, summaries = [], {}, []
    files = sorted(root.glob('0[1-7]_*/resumos/*.docx'))
    for f in files:
        rel = f.relative_to(root).as_posix()
        if f.name.startswith('~$'):
            continue
        items = file_items.get(rel, [])
        if not items:
            report.append(f'{rel}: não está ligado a nenhum item da planilha — ignorado (versão antiga?).')
            continue
        data = f.read_bytes()
        try:
            secs = Doc(f, assets, report).convert()
        except Exception as e:  # noqa
            report.append(f'{rel}: ERRO na conversão ({e}).')
            continue
        imgs = sorted(set(re.findall(r'data-asset="(img-[0-9a-f]+)"', ''.join(s['html'] for s in secs))))
        summaries.append({
            'id': 'sum-' + slug(f.name), 'file': rel, 'itemCodes': items, 'title': f.stem,
            'sections': secs, 'sourceHash': hashlib.sha1(data).hexdigest(), 'assetIds': imgs,
        })
    used = {a for s in summaries for a in s['assetIds']}
    ids = [s['id'] for s in summaries]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        sys.exit(f'IDs repetidos: {dup}')
    for k in missing:
        report.append(f'Planilha cita {k}, mas o arquivo não existe na pasta.')
    out_data = {'summaries': summaries, 'assets': [assets[a] for a in sorted(used)], 'report': report}
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(json.dumps(out_data, ensure_ascii=False), encoding='utf-8')
    tot_img = sum(len(a['data']) * 3 // 4 for a in out_data['assets'])
    tot_html = sum(len(s2['html']) for s in summaries for s2 in s['sections'])
    print(f'{len(summaries)} resumos, {sum(len(s["sections"]) for s in summaries)} seções, '
          f'{len(out_data["assets"])} imagens ({tot_img / 1e6:.1f} MB), texto {tot_html / 1e6:.1f} MB')
    for r in report:
        print(' -', r)


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else 'tools/out/summaries.json')
