"""E9 – Legislação: transforma o texto vigente das normas (tools/norm_text.py) em normas + dispositivos.
Saída: tools/out/norms.json (ignorado pelo git). Publicação no repositório PRIVADO de dados: tools/publish-norms.ts.
Leis/decretos: Título/Capítulo/Seção, Art., §, incisos, alíneas, itens. NORMAM: Capítulo/Seção, itens n.n., n.n.n., alíneas.
Trechos tachados (redação antiga/revogada) já foram removidos na extração."""
import hashlib, json, re, sys
from pathlib import Path

NOTE = re.compile(r'\s*\((?:Incluíd[oa]|Redação dada|Redaç[aã]o dada|Revogad[oa]|Vide|Vigência|Renumerad[oa]|Regulamento|Promulgação|Acrescid[oa]|Inclusão|Produção de efeito|Vetad[oa]|VETAD[OA])[^()]*(?:\([^()]*\)[^()]*)*\)')
DROP = [re.compile(p) for p in [
    r'^-\s*\d+(-\d+)?\s*-$', r'^NORMAM-\d+/DPC$', r'^Presidência da República$', r'^Casa Civil$', r'^Secretaria[- ]Geral$',
    r'^Subchefia para Assuntos Jurídicos$', r'^\(cid:\d+\)$', r'^\(\d\) ?Redação dada', r'^\(\d\) ?Incluíd', r'^Este texto não substitui', r'^\*$',
]]
ROMAN = r'(?:M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3}))'


def clean_lines(text: str, title_repeat: str | None):
    out = []
    for raw in text.splitlines():
        l = raw.strip()
        if not l:
            continue
        if any(p.search(l) for p in DROP):
            continue
        if title_repeat and l.replace(' ', '').upper().startswith(title_repeat):
            continue
        out.append(l)
    return out


def split_note(t: str):
    notes = [m.group(0).strip()[1:-1] for m in NOTE.finditer(t)]
    t = NOTE.sub('', t)
    t = re.sub(r'\s*\(\d\)(?=[\s;:.,]|$)', '', t)  # marcas de nota de rodapé (TM)
    t = re.sub(r'\s+', ' ', t).strip()
    return t, '; '.join(notes)


def finalize(provs):
    # dispositivo repetido (redação antiga não tachada no PDF): fica o que tem nota de redação/inclusão; senão o último
    best = {}
    for p in provs:
        q = best.get(p['id'])
        if q is None or not re.search(r'\((?:Redação dada|Incluíd)', q['text']) or re.search(r'\((?:Redação dada|Incluíd)', p['text']):
            if q is None or not re.search(r'\((?:Redação dada|Incluíd)', q['text']):
                best[p['id']] = p
    provs = [p for p in provs if best[p['id']] is p]
    for p in provs:
        p['text'] = re.sub(r'\(cid:1(76|86)\)', 'º', p['text'])
        p['text'] = re.sub(r'\bcapu t\b', 'caput', p['text'])
        p['text'] = re.sub(r'\b(inciso|incisos) (I{1,3}) (I{1,3})\b', lambda m: f'{m.group(1)} {m.group(2)}{m.group(3)}', p['text'])
        paras = [split_note(x) for x in p['text'].split('\n')] if p['normId'].startswith('normam') else [split_note(p['text'])]
        p['text'] = '\n'.join(t for t, _ in paras if t)
        p['note'] = '; '.join(n for _, n in paras if n)
        acts = [(int(y.group(1)) if y else 0, n) for n in p['note'].split('; ') if n for y in [re.search(r'(\d{4})\s*\)?$', n.strip())]]
        if acts:
            top = max(a for a, _ in acts)
            if any(n.startswith('Revogad') for a, n in acts if a == top) and p['type'] not in ('titulo', 'capitulo', 'secao', 'subsecao', 'livro', 'anexo'):
                p['revoked'] = True
                p['text'] = '(Revogado)'
    return provs


# ---------- leis e decretos ----------
P_HEAD = re.compile(r'^(TÍTULO|CAPÍTULO|Seção|SEÇÃO|Subseção|SUBSEÇÃO|LIVRO)\s+([IVXLC]+|[ÚU]NIC[OA]|\d+)\b\.?\s*(.*)$')
P_ART = re.compile(r'^Art\s?\.?\s*(\d+)\s*(?:[ºo°]|\.º)?\s*(-[A-Z])?\s*[.\-–]?\s*(?=\S)(?!\d)(.*)$')
P_ARTS = re.compile(r'^Arts?\.\s*([\dº ,e]+?|\d+\s*a\s*\d+)\s*-?\s*\.{5,}.*$')
P_PAR = re.compile(r'^(?:§\s*(\d+)\s*[ºo°]?\.?(-[A-Z])?|Parágrafo único\.?)\s*[-–]?\s*(.*)$')
P_INC = re.compile(r'^(' + ROMAN + r')(-[A-Z])?\s*[-–—]\s*(.*)$')
P_ALI = re.compile(r'^([a-z])(-[A-Z])?\)\s*(.*)$')
P_ITEM = re.compile(r'^(\d{1,2})\.\s+(.*)$')


def parse_law(lines, norm_id):
    provs, order = [], 0
    heads = {}  # nível → id
    cur = None  # dispositivo aberto (recebe continuação)
    art = par = inc = ali = None
    started = False
    pend_head = None
    annex = waiting = False
    quote = 0

    def add(typ, label, text, parent, key, heading=None):
        nonlocal order, cur
        order += 1
        if annex and key != 'anexo':
            key = 'a/' + key
        p = {'id': f'{norm_id}:{key}', 'normId': norm_id, 'parentId': parent, 'type': typ, 'label': label, 'text': text, 'order': order}
        if heading is not None:
            p['heading'] = heading
        provs.append(p)
        cur = p
        return p['id']

    lvl = {'LIVRO': 0, 'TÍTULO': 1, 'CAPÍTULO': 2, 'SEÇÃO': 3, 'Seção': 3, 'SUBSEÇÃO': 4, 'Subseção': 4}
    for l in lines:
        if re.match(r'^(Brasília|Rio de Janeiro),', l) and started:
            if annex:
                break
            annex, waiting, cur = True, True, None
            continue
        if waiting:
            if re.match(r'^(ANEXO|REGULAMENTO)', l):
                waiting = False
                heads.clear()
                hid = add('anexo', 'Anexo', '', None, 'anexo', heading=l)
                heads[-1] = hid
                pend_head = hid
            continue
        m = P_HEAD.match(l)
        if m and len(l) < 120:
            started = True
            kind = m.group(1)
            n = lvl[kind]
            parent = next((heads[k] for k in sorted(heads, reverse=True) if k < n), None)
            for k in [k for k in heads if k >= n]:
                del heads[k]
            label = f'{kind.capitalize() if kind.isupper() else kind} {m.group(2)}'
            hid = add({0: 'livro', 1: 'titulo', 2: 'capitulo', 3: 'secao', 4: 'subsecao'}[n], label, '', parent, f'h{order}', heading=m.group(3).strip())
            heads[n] = hid
            pend_head = hid if not m.group(3).strip() else None
            art = par = inc = ali = None
            continue
        if pend_head and not P_ART.match(l) and not P_HEAD.match(l) and l.upper() == l and len(l) < 140:
            provs[-1]['heading'] = (provs[-1].get('heading', '') + ' ' + l).strip()
            continue
        pend_head = None
        if quote > 0 or (started and l.lstrip().startswith(('“', '"')) and cur is not None):
            quote += l.count('“') - l.count('”') + (l.count('"') % 2 if quote == 0 and l.lstrip().startswith('"') else 0)
            if l.count('"') and quote > 0 and l.rstrip().endswith(('" (NR)', '"')):
                quote = 0
            t = re.sub(r'\.{4,}', '…', l)
            cur['text'] = (cur['text'] + '\n' + t).strip()
            continue
        m = P_ARTS.match(l)
        if m and started:
            lab = re.sub(r'\s+', ' ', m.group(1).replace('º', '')).strip()
            parent = next((heads[k] for k in sorted(heads, reverse=True)), None)
            add('artigo', ('Arts. ' if re.search(r'\D', lab) else 'Art. ') + lab, '(Revogados)', parent, 'arts' + re.sub(r'\D+', '-', lab))
            cur = None
            continue
        m = P_ART.match(l)
        if m:
            started = True
            lab = f'Art. {m.group(1)}{"º" if int(m.group(1)) < 10 else ""}{m.group(2) or ""}'
            parent = next((heads[k] for k in sorted(heads, reverse=True)), None)
            art = add('artigo', lab, m.group(3), parent, f'art{m.group(1)}{m.group(2) or ""}')
            par = inc = ali = None
            continue
        if not started:
            continue
        m = P_PAR.match(l)
        if m and art:
            lab = 'Parágrafo único' if m.group(1) is None else f'§ {m.group(1)}º{m.group(2) or ""}'
            par = add('paragrafo', lab, m.group(3), art, art.split(':', 1)[1].removeprefix('a/') + '/' + ('pu' if m.group(1) is None else f'p{m.group(1)}{m.group(2) or ""}'))
            inc = ali = None
            continue
        m = P_INC.match(l)
        if m and art and m.group(1):
            parent = par or art
            inc = add('inciso', m.group(1) + (m.group(2) or ''), m.group(3), parent, parent.split(':', 1)[1].removeprefix('a/') + '/' + m.group(1) + (m.group(2) or ''))
            ali = None
            continue
        m = P_ALI.match(l)
        if m and art:
            parent = inc or par or art
            ali = add('alinea', m.group(1) + ')', m.group(3), parent, parent.split(':', 1)[1].removeprefix('a/') + '/' + m.group(1))
            continue
        m = P_ITEM.match(l)
        if m and art and (ali or inc or par):
            parent = ali or inc or par
            add('item', m.group(1) + '.', m.group(2), parent, parent.split(':', 1)[1].removeprefix('a/') + '/i' + m.group(1))
            continue
        if cur is not None:  # continuação do dispositivo aberto
            cur['text'] = (cur['text'] + ' ' + l).strip()
    return finalize(provs)


# ---------- NORMAM ----------
N_CAP = re.compile(r'^CAPÍTULO\s+(\d+)$')
N_SEC = re.compile(r'^SEÇÃO\s+([IVXL]+)$')
N_ITEM = re.compile(r'^(\d+\.\d+)\.?\s+(.+)$')
N_SUB = re.compile(r'^(\d+\.\d+\.\d+)\.?\s+(.+)$')
N_ALI = re.compile(r'^([a-z])\)\s+(.+)$')


def parse_normam(lines, norm_id, last_chapter=99):
    # começa no corpo (2ª ocorrência de "CAPÍTULO 1"), termina no primeiro ANEXO depois do último capítulo
    idx = [i for i, l in enumerate(lines) if l == 'CAPÍTULO 1']
    lines = lines[idx[0]:] if idx else lines
    provs, order = [], 0
    cap = sec = item = sub = None
    cur = None
    expect = None

    def add(typ, label, text, parent, key, heading=None):
        nonlocal order, cur
        order += 1
        p = {'id': f'{norm_id}:{key}', 'normId': norm_id, 'parentId': parent, 'type': typ, 'label': label, 'text': text, 'order': order}
        if heading is not None:
            p['heading'] = heading
        provs.append(p)
        cur = p
        return p['id']

    for l in lines:
        if re.match(r'^ANEXO\s+\d', l) and cap:
            break
        m = N_CAP.match(l)
        if m:
            if int(m.group(1)) > last_chapter:
                break
            cap = add('capitulo', f'Capítulo {m.group(1)}', '', None, f'c{m.group(1)}', heading='')
            sec = item = sub = None
            expect = 'cap'
            continue
        m = N_SEC.match(l)
        if m and cap:
            sec = add('secao', f'Seção {m.group(1)}', '', cap, f'{cap.split(":")[1]}s{m.group(1)}', heading='')
            item = sub = None
            expect = 'sec'
            continue
        if expect and l.upper() == l and not N_ITEM.match(l):
            provs[-1]['heading'] = (provs[-1]['heading'] + ' ' + l).strip()
            continue
        expect = None
        m = N_SUB.match(l)
        if m and item and not m.group(1).startswith(item.split(':')[1] + '.'):
            m = None
        if m and item:
            sub = add('item', m.group(1), m.group(2), item, m.group(1))
            continue
        m = N_ITEM.match(l)
        if m and item and tuple(map(int, m.group(1).split('.'))) <= tuple(map(int, item.split(':')[1].split('.'))):
            m = None
        if m and not l[len(m.group(1))] == '.' and m.group(2).upper() != m.group(2):
            m = None
        if m and cap and m.group(1).split('.')[0] == cap.split(':c')[1]:
            title = m.group(2)
            if title.upper() == title:  # título do item
                item = add('item', m.group(1), '', sec or cap, m.group(1), heading=title)
            else:
                item = add('item', m.group(1), title, sec or cap, m.group(1))
            sub = None
            continue
        m = N_ALI.match(l)
        if m and item:
            parent = sub or item
            add('alinea', m.group(1) + ')', m.group(2), parent, parent.split(':', 1)[1] + '/' + m.group(1))
            continue
        if cur is not None and cap:
            cur['text'] = (cur['text'] + ('\n' if cur['text'].endswith(('.', ':', ';')) else ' ') + l).strip()
    return finalize(provs)


NORMS = [
    # arquivo, id, itemCode, título, tipo, versão, repetição de cabeçalho a ignorar
    ('Lei_9537_1997_LESTA_compilada', 'lei-9537-1997', 'IV-9', 'Lei nº 9.537/1997 – LESTA (Segurança do Tráfego Aquaviário)', 'lei', 'Compilada Planalto (com Lei 14.813/2024)', None),
    ('Lei_14813_2024_Praticagem', 'lei-14813-2024', 'IV-10', 'Lei nº 14.813/2024 – Praticagem', 'lei', 'Planalto', None),
    ('Decreto_2596_1998_RLESTA', 'decreto-2596-1998', 'IV-11', 'Decreto nº 2.596/1998 – RLESTA', 'decreto', 'Compilado Planalto', None),
    ('Lei 2180 05-fev-1954 - Tribunal Maritimo', 'lei-2180-1954', 'IV-8', 'Lei nº 2.180/1954 – Tribunal Marítimo', 'lei', 'Texto consolidado (Tribunal Marítimo)', 'LEIN2.180,DE05DEFEVEREIRODE1954'),
    ('Lei_9432_1997_Transporte_Aquaviario', 'lei-9432-1997', 'IV-25', 'Lei nº 9.432/1997 – Ordenação do Transporte Aquaviário', 'lei', 'Compilada Planalto', None),
    ('Decreto_2256_1997_REB', 'decreto-2256-1997', 'IV-22', 'Decreto nº 2.256/1997 – REB', 'decreto', 'Compilado Planalto', None),
    ('Lei_12815_2013_Portos', 'lei-12815-2013', 'IV-16', 'Lei nº 12.815/2013 – Lei dos Portos', 'lei', 'Compilada Planalto', None),
    ('Lei_7642_1987_PEM', 'lei-7642-1987', 'IV-23', 'Lei nº 7.642/1987 – Procuradoria Especial da Marinha', 'lei', 'Planalto', None),
    ('Lei_7652_1988_Registro_Prop_Maritima', 'lei-7652-1988', 'IV-24', 'Lei nº 7.652/1988 – Registro da Propriedade Marítima', 'lei', 'Compilada Planalto', None),
    ('LC_97_1999_Forcas_Armadas', 'lc-97-1999', 'IV-17', 'Lei Complementar nº 97/1999 – Forças Armadas', 'lei', 'Compilada Planalto', None),
    ('Decreto_12481_2025_Politica_Maritima', 'decreto-12481-2025', 'IV-21', 'Decreto nº 12.481/2025 – Política Marítima Nacional', 'decreto', 'Planalto', None),
    ('normam-311', 'normam-311', 'IV-4', 'NORMAM-311/DPC – Serviço de Praticagem', 'normam', 'Edição vigente (pasta normas_vigentes)', None),
]

if __name__ == '__main__':
    src = Path(sys.argv[1] if len(sys.argv) > 1 else 'tools/out/norms_txt')
    norms, provs = [], []
    for fname, nid, item, title, kind, ver, rep in NORMS:
        text = (src / f'v_{fname}.txt').read_text()
        lines = clean_lines(text, rep)
        ps = parse_normam(lines, nid, last_chapter=5) if kind == 'normam' else parse_law(lines, nid)
        ps = [p for p in ps if p['text'] or p['type'] in ('livro', 'titulo', 'capitulo', 'secao', 'subsecao') or p.get('heading')]
        for p in ps:
            p['versionLabel'] = ver
        h = hashlib.sha1(json.dumps([(p['id'], p['text']) for p in ps], ensure_ascii=False).encode()).hexdigest()[:12]
        norms.append({'id': nid, 'itemCode': item, 'title': title, 'kind': kind, 'versionLabel': ver, 'sourceFile': f'04_Legislacao/normas_vigentes/{fname}.pdf', 'textHash': h, 'status': 'vigente'})
        provs += ps
        arts = sum(1 for p in ps if p['type'] in ('artigo',) or (kind == 'normam' and p['type'] == 'item'))
        print(f'{nid}: {len(ps)} dispositivos, {arts} artigos/itens', file=sys.stderr)
    Path('tools/out/norms.json').write_text(json.dumps({'norms': norms, 'provisions': provs}, ensure_ascii=False, indent=1))
