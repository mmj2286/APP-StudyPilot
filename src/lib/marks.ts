/**
 * Marca no DOM as ocorrências de um texto (mesmo atravessando negritos/cores), envolvendo cada pedaço em <mark>.
 * Retorna os elementos criados (o primeiro de cada ocorrência vem primeiro).
 */
export function markText(root: HTMLElement, needle: string, className: string, opts: { all?: boolean; caseInsensitive?: boolean } = {}): HTMLElement[] {
  const fold = (s: string) => (opts.caseInsensitive ? s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : s)
  const n = fold(needle.replace(/\s+/g, ' ').trim())
  if (!n) return []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  for (let t = walker.nextNode(); t; t = walker.nextNode()) nodes.push(t as Text)
  // texto concatenado com espaços colapsados, guardando a posição de origem de cada caractere
  let flat = ''
  const map: { node: Text; offset: number }[] = []
  for (const node of nodes) {
    const v = node.data
    for (let i = 0; i < v.length; i++) {
      const ch = /\s/.test(v[i]!) ? ' ' : v[i]!
      if (ch === ' ' && flat.endsWith(' ')) continue
      // a dobra (sem acento) pode mudar o tamanho: dobramos caractere a caractere
      const f = fold(ch)
      for (let k = 0; k < f.length; k++) {
        flat += f[k]
        map.push({ node, offset: i })
      }
    }
  }
  const created: HTMLElement[] = []
  const ranges: { start: number; end: number }[] = []
  let from = 0
  for (;;) {
    const i = flat.indexOf(n, from)
    if (i < 0) break
    ranges.push({ start: i, end: i + n.length - 1 })
    if (!opts.all) break
    from = i + n.length
  }
  // aplica de trás para frente para não invalidar posições
  for (const r of ranges.reverse()) {
    const segs = new Map<Text, { a: number; b: number }>()
    for (let p = r.start; p <= r.end; p++) {
      const { node, offset } = map[p]!
      const s = segs.get(node)
      if (s) { s.a = Math.min(s.a, offset); s.b = Math.max(s.b, offset) }
      else segs.set(node, { a: offset, b: offset })
    }
    const pieces: HTMLElement[] = []
    for (const [node, { a, b }] of [...segs].reverse()) {
      const range = document.createRange()
      range.setStart(node, a)
      range.setEnd(node, b + 1)
      const mark = document.createElement('mark')
      mark.className = className
      range.surroundContents(mark)
      pieces.unshift(mark)
    }
    created.unshift(...pieces)
  }
  return created
}
