"""Lê a planilha de mapeamento (abas Mapeamento e Cronograma) e grava tools/out/plan-raw.json.

Uso: python tools/extract_plan.py "<caminho da planilha .xlsx>" [saida.json]
O JSON gerado contém dados pessoais de estudo: fica em tools/out/ (ignorado pelo Git — constituição, art. 9º).
"""
import json
import re
import sys
from datetime import date, datetime
from pathlib import Path

import openpyxl


def iso(v):
    if isinstance(v, (datetime, date)):
        return v.strftime('%Y-%m-%d')
    return v


def txt(v):
    return None if v is None else str(v).strip()


def resolve_pdfs(field, root: Path):
    """Acha os PDFs citados (texto livre) e devolve só os que existem na pasta do projeto."""
    if not field:
        return []
    found, first = [], None
    for piece in re.findall(r'[^;+]*?\.pdf', field, re.I):
        piece = piece.strip()
        m = re.search(r'0\d_[^/;]+/.*$', piece)
        cands = []
        if m:
            cands.append(m.group(0))
        elif first:
            name = re.sub(r'^[\s/–-]*', '', piece)
            folder = first.rsplit('/', 1)[0]
            cands.append(f'{folder}/{name}')
            # "PNA - Volume 2.pdf / Volume 3.pdf" → "PNA - Volume 3.pdf"
            w = name.split(' ')[0]
            base = first.rsplit('/', 1)[1]
            if w and w in base:
                cands.append(f'{folder}/{base[:base.index(w)]}{name}')
        for c in cands:
            if (root / c).is_file():
                found.append(c)
                first = first or c
                break
        else:
            if m and not first:
                first = m.group(0)
    return list(dict.fromkeys(found))


def main(src: str, out: str):
    wb = openpyxl.load_workbook(src, data_only=True)
    mp = wb['Mapeamento']
    header = [c.value for c in mp[1]]
    expected = ['Matéria', 'Nº', 'Nome da matéria', 'Referência (Anexo 2-B, 2026)']
    if header[:4] != expected:
        sys.exit(f'Cabeçalho inesperado na aba Mapeamento: {header[:4]}')
    mapeamento = []
    for r in mp.iter_rows(min_row=2, values_only=True):
        if not r[0] or r[1] is None:
            continue
        mapeamento.append({
            'materia': txt(r[0]), 'num': int(r[1]), 'nomeMateria': txt(r[2]), 'referencia': txt(r[3]),
            'capitulos': txt(r[4]), 'situacao': txt(r[5]), 'arquivo': txt(r[6]), 'arquivoProjeto': txt(r[7]),
            'resumo': txt(r[8]), 'resumoExistente': txt(r[9]), 'comoObter': txt(r[10]), 'acao': txt(r[11]),
            'prioridade': txt(r[12]), 'inicioPrevisto': txt(r[13]),
            'pdfs': resolve_pdfs(txt(r[7]), Path(src).parent),
        })
    cr = wb['Cronograma']
    cronograma = []
    for r in cr.iter_rows(min_row=2, values_only=True):
        if not isinstance(r[0], int):
            continue
        cronograma.append({
            'sem': r[0], 'inicio': iso(r[1]), 'fim': iso(r[2]), 'fase': txt(r[3]), 'texto': txt(r[4]) or '',
            'horasConteudo': r[5] or 0, 'horasIngles': r[6] or 0, 'horasRevisao': r[7] or 0,
        })
    data = {'sourceFile': Path(src).name, 'mapeamento': mapeamento, 'cronograma': cronograma}
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{len(mapeamento)} itens, {len(cronograma)} semanas → {out}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'tools/out/plan-raw.json')
