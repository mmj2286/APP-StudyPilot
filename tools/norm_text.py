"""Extrai o texto VIGENTE de PDFs de normas (Planalto/DPC), descartando trechos tachados
(redações antigas e dispositivos revogados aparecem riscados nos textos compilados).
Uso: python3 tools/norm_text.py arquivo.pdf > saida.txt   (saída fica em tools/out/, nunca no repositório)"""
import sys
import pdfplumber


def struck_filter(page):
    segs = [l for l in page.lines if abs(l['top'] - l['bottom']) < 1.5]
    segs += [r for r in page.rects if (r['bottom'] - r['top']) < 1.5 and (r['x1'] - r['x0']) > 3]

    def keep(obj):
        if obj.get('object_type') != 'char':
            return True
        h = obj['bottom'] - obj['top']
        cx = (obj['x0'] + obj['x1']) / 2
        for s in segs:
            y = (s['top'] + s['bottom']) / 2
            if s['x0'] - 0.5 <= cx <= s['x1'] + 0.5 and obj['top'] + 0.3 * h <= y <= obj['top'] + 0.8 * h:
                return False
        return True
    return keep


def extract(path: str) -> str:
    out = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            p = page.filter(struck_filter(page))
            out.append(p.extract_text(x_tolerance=1.5, y_tolerance=3) or '')
    return '\n'.join(out)


if __name__ == '__main__':
    print(extract(sys.argv[1]))
