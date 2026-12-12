/**
 * Legislação (RF-07, TD-28): funções puras sobre normas e dispositivos.
 * - rótulo completo ("Art. 13, § 4º, I"), grupos da árvore;
 * - treinos gerados na hora: números escondidos e "qual artigo?";
 * - lacuna a partir das palavras do texto oficial;
 * - comparação de versão pendente.
 */

export type NormKind = 'lei' | 'decreto' | 'normam'
export type TNorm = {
  id: string; itemCode: string; title: string; kind: NormKind; versionLabel: string; sourceFile: string; textHash: string
  status: 'vigente' | 'pendente'; pendingVersionLabel?: string; validatedAt?: string; deletedAt?: string; updatedAt: string; createdAt: string
}
export type ProvType = 'livro' | 'titulo' | 'capitulo' | 'secao' | 'subsecao' | 'anexo' | 'artigo' | 'paragrafo' | 'inciso' | 'alinea' | 'item'
export type TProvision = {
  id: string; normId: string; parentId?: string; type: ProvType; label: string; heading?: string; text: string; note?: string; order: number
  revoked?: boolean; pendingChange?: 'novo' | 'alterado' | 'removido'; pendingText?: string; pendingNote?: string; changedAt?: string
  deletedAt?: string; updatedAt: string; createdAt: string
}

export const HEADING_TYPES: ProvType[] = ['livro', 'titulo', 'capitulo', 'secao', 'subsecao', 'anexo']
export const isHeading = (p: Pick<TProvision, 'type'>) => HEADING_TYPES.includes(p.type)
/** Dispositivo "lido" (tem texto vigente e não é título nem revogado). Pendente "novo" ainda não existe. */
export const isLive = (p: TProvision) => !p.deletedAt && !isHeading(p) && !p.revoked && p.pendingChange !== 'novo' && p.text.trim().length > 0

export type ById = Map<string, TProvision>
export const byId = (ps: TProvision[]): ById => new Map(ps.map((p) => [p.id, p]))

/** Sobe a árvore até o artigo (leis) ou até o item de 2 níveis (NORMAM, ex.: 2.27). */
export function articleOf(p: TProvision, map: ById): TProvision {
  let cur: TProvision | undefined = p
  let last = p
  while (cur && !isHeading(cur)) {
    last = cur
    if (cur.type === 'artigo') return cur
    if (cur.type === 'item' && /^\d+\.\d+$/.test(cur.label)) return cur
    cur = cur.parentId ? map.get(cur.parentId) : undefined
  }
  return last
}

/** "Art. 13, § 4º, I, a)" — ou, na NORMAM, "item 2.2.3, b)". */
export function fullLabel(p: TProvision, map: ById): string {
  const chain: TProvision[] = []
  let cur: TProvision | undefined = p
  while (cur && !isHeading(cur)) {
    chain.unshift(cur)
    if (cur.type === 'artigo') break
    cur = cur.parentId ? map.get(cur.parentId) : undefined
  }
  if (chain[0]?.type === 'item' && /^\d/.test(chain[0].label)) {
    const items = chain.filter((c) => c.type === 'item')
    const rest = chain.filter((c) => c.type !== 'item').map((c) => c.label)
    return [`item ${items[items.length - 1]!.label}`, ...rest].join(', ')
  }
  return chain.map((c) => c.label).join(', ')
}

export function depthOf(p: TProvision, map: ById): number {
  let d = 0
  let cur = p.parentId ? map.get(p.parentId) : undefined
  while (cur && !isHeading(cur)) {
    d++
    cur = cur.parentId ? map.get(cur.parentId) : undefined
  }
  return d
}

export type Group = { id: string; title: string; items: TProvision[] }
/** Grupos da árvore: cada capítulo (ou o título/anexo mais próximo) com seus dispositivos, na ordem da norma. */
export function groupsOf(ps: TProvision[]): Group[] {
  const sorted = [...ps].filter((p) => !p.deletedAt).sort((a, b) => a.order - b.order)
  const map = byId(sorted)
  const groups: Group[] = []
  const gIndex = new Map<string, Group>()
  const headTitle = (h: TProvision) => [h.label, h.heading].filter(Boolean).join(' – ')
  for (const p of sorted) {
    if (isHeading(p)) {
      // capítulo abre grupo; título/seção/anexo sem capítulo também
      const anc: TProvision[] = []
      let c: TProvision | undefined = p
      while (c) { anc.unshift(c); c = c.parentId ? map.get(c.parentId) : undefined }
      const cap = anc.find((a) => a.type === 'capitulo')
      if (p.type === 'capitulo' || (!cap && !groups.length) || (!cap && (p.type === 'titulo' || p.type === 'anexo' || p.type === 'livro'))) {
        const prefix = anc.filter((a) => a.type === 'anexo').map(() => 'Anexo · ').join('')
        const g = { id: p.id, title: prefix + headTitle(p), items: [] as TProvision[] }
        groups.push(g)
        gIndex.set(p.id, g)
        continue
      }
    }
    if (!groups.length) groups.push({ id: `${p.normId}:texto`, title: 'Texto', items: [] })
    groups[groups.length - 1]!.items.push(p)
  }
  return groups
}

// ---------- números ----------
const UNITS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
  treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
}
const TENS: Record<string, number> = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, 'cinqüenta': 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 }
const HUNDREDS: Record<string, number> = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, mil: 1000 }
const WORD = Object.keys({ ...UNITS, ...TENS, ...HUNDREDS }).sort((a, b) => b.length - a.length).join('|')
const EXT = `(?:${WORD})(?:\\s+e\\s+(?:${WORD}))*`
const UNIT_WORDS = 'dias?|anos?|meses|m[eê]s|horas?|minutos?|semanas?|metros|milhas|n[oó]s|ju[ií]zes|membros|vezes|por\\s+cento|toneladas|quadrimestres?|anos\\s+de\\s+idade|pr[aá]ticos|manobras|fainas|vagas|candidatos|oficiais|turnos|per[ií]odos'

/** Converte "trinta e cinco" → 35; "cento e vinte" → 120. */
export function extensoToNumber(s: string): number | null {
  const parts = s.toLowerCase().trim().split(/\s+e\s+|\s+/).filter(Boolean)
  if (!parts.length) return null
  let total = 0
  for (const w of parts) {
    const v = UNITS[w] ?? TENS[w] ?? HUNDREDS[w]
    if (v === undefined) return null
    if (w === 'mil') total = (total || 1) * 1000
    else total += v
  }
  return total
}

export type Slot = { start: number; end: number; answer: string; value: number | null; hint?: string }

const BEFORE_REF = /(?:n[º°o]\.?|art(?:s|igos?)?\.?|§+|incisos?|al[ií]neas?|itens?|item|anexos?|lei|decreto(?:-lei)?|complementar|normam-?|cap[ií]tulos?|se[çc][ãa]o|portaria|resolu[çc][ãa]o|mp|medida provis[óo]ria|obs|nota|figura|tabela|quadro|modelo|etapa|fase|grupo|classe)\.?\s*$/i

/** Números escondíveis: prazos, quantidades, percentuais e limites (não referências a leis, artigos ou anos). */
export function numberSlots(text: string): Slot[] {
  const out: Slot[] = []
  const re = new RegExp(`(\\d+\\/\\d+|\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:,\\d+)?)(\\s*%)?|\\b(${EXT})\\s+(?=(?:${UNIT_WORDS})\\b)`, 'gi')
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const start = m.index
    const before = text.slice(Math.max(0, start - 22), start)
    const after = text.slice(start + m[0].length, start + m[0].length + 3)
    if (m[1]) {
      const raw = m[1]
      if (BEFORE_REF.test(before) || /https?:|\/\/|www\./i.test(before)) continue
      const wide = text.slice(Math.max(0, start - 60), start)
      if (/(?:arts?\.|artigos|§§|incisos|itens|n[ºo°]s?\.?)\s*(?:[\dº°A-Z-]+\s*,\s*)*(?:[\dº°A-Z-]+\s*)?(?:,|e)\s*$/i.test(wide)) continue
      if (/(?:rev\.|[A-Za-z]-)$/i.test(before)) continue
      if (/^\.(?!\d)/.test(after) && /(^|[\s;:])$/.test(before)) continue
      if (/^[aªoº](\s|$)/.test(after) || /^\s?[-–—]\s/.test(after) || /^\)/.test(after)) continue
      if (/\d[.,]?$/.test(before) || /^[.,]?\d/.test(after) || /^\s?[º°ª]/.test(after) || /^-[A-Z]/.test(after) || /^o\b/.test(after)) continue
      if (/^(19|20)\d\d$/.test(raw) && /de\s*$/i.test(before)) continue
      if (/^\d{4,}$/.test(raw) && !m[2]) continue
      if (/^\d+\.\d+$/.test(raw.replace(/\.\d{3}$/, '')) && !/\.\d{3}/.test(raw)) continue
      if (/\b(dia|de)\s*$/i.test(before) && /^\s*de\s+(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)/i.test(text.slice(start + raw.length, start + raw.length + 14))) continue
      let end = start + m[0].length
      // "100 m (cem metros)" / "2/3 (dois terços)": esconde também o extenso entre parênteses
      const par = /^(\s*[a-zA-Zçã]{0,10})?\s*\(([^)]{2,40})\)/.exec(text.slice(end))
      let unitTail = ''
      if (par && !/\d/.test(par[2]!) && (extensoToNumber(par[2]!.replace(/\s+(metros|dias|anos|meses|horas|terços|por cento|quartos|quintos|centésimos)$/i, '').trim()) !== null || /terç|quart|quint|centésim/i.test(par[2]!))) {
        unitTail = par[1] ?? ''
        end += par[0].length
      }
      const value = raw.includes('/') ? null : Number(raw.replace(/\./g, '').replace(',', '.'))
      out.push({ start, end, answer: raw + (m[2] ? '%' : ''), value, hint: unitTail.trim() || undefined })
      re.lastIndex = end
    } else if (m[3]) {
      const v = extensoToNumber(m[3])
      if (v === null || v === 1) continue
      out.push({ start, end: start + m[3].length, answer: m[3], value: v })
    }
  }
  return out
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Aceita "5", "cinco", "5 dias", "2/3", "50%". */
export function checkNumber(given: string, slot: Slot): boolean {
  const g = norm(given).replace(/\b(dias?|anos?|meses|horas?|metros|m|por cento|%)\b/g, '').replace('%', '').trim()
  if (!g) return false
  if (slot.answer.includes('/')) return g.replace(/\s/g, '') === slot.answer.replace(/\s/g, '')
  if (slot.value === null) return g === norm(slot.answer)
  const asNum = /^[\d.,]+$/.test(g) ? Number(g.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) : extensoToNumber(g.replace(/ê/g, 'ê'))
  if (asNum !== null && !Number.isNaN(asNum)) return asNum === slot.value
  const ext = extensoToNumber(norm(given).replace('tres', 'três'))
  return ext !== null && ext === slot.value
}

// ---------- treinos ----------
export type DrillKind = 'numeros' | 'dispositivo'
export type Drill =
  | { kind: 'numeros'; id: string; provisionId: string; normId: string; where: string; before: string; after: string; slot: Slot }
  | { kind: 'dispositivo'; id: string; provisionId: string; normId: string; text: string; options: string[]; answer: string }

/** Identificador estável no histórico (reviewLogs.cardId) — permite reconstruir a pergunta no caderno de erros. */
export const drillLogId = (d: Drill) => d.id
export const LEG_PREFIX = 'leg:'

const CONTEXT = 260
function clip(text: string, start: number, end: number) {
  const a = Math.max(0, start - CONTEXT)
  const b = Math.min(text.length, end + CONTEXT)
  return { before: (a > 0 ? '…' : '') + text.slice(a, start), after: text.slice(end, b) + (b < text.length ? '…' : '') }
}

export function numberDrill(p: TProvision, idx: number, map: ById): Drill | null {
  const s = numberSlots(p.text)[idx]
  if (!s) return null
  const { before, after } = clip(p.text, s.start, s.end)
  return { kind: 'numeros', id: `${LEG_PREFIX}${p.id}:n${idx}`, provisionId: p.id, normId: p.normId, where: fullLabel(p, map), before, after: (s.hint ? ` ${s.hint}` : '') + after, slot: s }
}

/** Rótulo usado como resposta em "Qual artigo?": o artigo (leis) ou item n.n (NORMAM). */
export const answerLabel = (p: TProvision, map: ById) => {
  const a = articleOf(p, map)
  return a.type === 'item' ? `item ${a.label}` : a.label
}

export function whichDrill(p: TProvision, pool: TProvision[], map: ById, rnd: () => number = Math.random): Drill | null {
  const answer = answerLabel(p, map)
  const labels = [...new Set(pool.map((q) => answerLabel(q, map)))].filter((l) => l !== answer)
  if (labels.length < 3) return null
  // distratores próximos na norma (mais difíceis) + um sorteado
  const art = articleOf(p, map)
  const near = [...new Set(pool.filter((q) => Math.abs(articleOf(q, map).order - art.order) < 400).map((q) => answerLabel(q, map)))].filter((l) => l !== answer)
  const pick: string[] = []
  const take = (arr: string[]) => {
    const a = [...arr]
    while (a.length && pick.length < 3) {
      const [x] = a.splice(Math.floor(rnd() * a.length), 1)
      if (!pick.includes(x!)) pick.push(x!)
    }
  }
  take(near.slice(0, 12))
  take(labels)
  const options = shuffle([answer, ...pick.slice(0, 3)], rnd)
  const text = p.text.length > 520 ? p.text.slice(0, 520).replace(/\s+\S*$/, '') + '…' : p.text
  return { kind: 'dispositivo', id: `${LEG_PREFIX}${p.id}:q`, provisionId: p.id, normId: p.normId, text, options, answer }
}

export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

/** Monta uma rodada: n perguntas do tipo pedido (ou misto), sem repetir dispositivo. */
export function buildDrills(ps: TProvision[], kind: DrillKind | 'misto', n = 10, rnd: () => number = Math.random): Drill[] {
  const live = ps.filter(isLive)
  const map = byId(ps)
  const out: Drill[] = []
  const used = new Set<string>()
  const numPool = shuffle(live.filter((p) => numberSlots(p.text).length > 0), rnd)
  const whichPool = shuffle(live.filter((p) => p.text.length >= 70), rnd)
  const wantNum = kind === 'numeros' ? n : kind === 'misto' ? Math.ceil(n / 2) : 0
  for (const p of numPool) {
    if (out.length >= wantNum) break
    if (used.has(p.id)) continue
    const slots = numberSlots(p.text)
    const d = numberDrill(p, Math.floor(rnd() * slots.length), map)
    if (d) { out.push(d); used.add(p.id) }
  }
  for (const p of whichPool) {
    if (out.length >= n) break
    if (used.has(p.id)) continue
    const d = whichDrill(p, live, map, rnd)
    if (d) { out.push(d); used.add(p.id) }
  }
  return kind === 'misto' ? shuffle(out, rnd) : out
}

/** Reconstrói a pergunta a partir do id gravado no histórico ("leg:<provisionId>:n2" / ":q"). */
export function drillFromLogId(logId: string, ps: TProvision[], rnd: () => number = Math.random): Drill | null {
  if (!logId.startsWith(LEG_PREFIX)) return null
  const rest = logId.slice(LEG_PREFIX.length)
  const k = rest.lastIndexOf(':')
  const pid = rest.slice(0, k)
  const tag = rest.slice(k + 1)
  const map = byId(ps)
  const p = map.get(pid)
  if (!p || !isLive(p)) return null
  if (tag === 'q') return whichDrill(p, ps.filter(isLive), map, rnd)
  if (tag.startsWith('n')) return numberDrill(p, Number(tag.slice(1)), map)
  return null
}

// ---------- lacuna ----------
/** Quebra o texto em palavras tocáveis (mantém espaços e pontuação fora da palavra). */
export function tokenize(text: string): { t: string; word: boolean }[] {
  return text.split(/(\s+)/).filter((x) => x.length).flatMap((chunk) => {
    if (/^\s+$/.test(chunk)) return [{ t: chunk, word: false }]
    const m = /^([("“]*)(.*?)([)"”.,;:!?]*)$/.exec(chunk)!
    return [m[1] ? { t: m[1], word: false } : null, m[2] ? { t: m[2], word: true } : null, m[3] ? { t: m[3], word: false } : null].filter(Boolean) as { t: string; word: boolean }[]
  })
}

/** Junta palavras escondidas vizinhas numa só lacuna: "{{cinco dias úteis}}". */
export function clozeFrom(text: string, hidden: Set<number>): string {
  const toks = tokenize(text)
  let out = ''
  let open = false
  toks.forEach((tk, i) => {
    const hide = tk.word && hidden.has(i)
    if (hide && !open) { out += '{{'; open = true }
    if (!hide && open) {
      // espaço entre duas palavras escondidas fica dentro da lacuna
      const nextHidden = !tk.word && /^\s+$/.test(tk.t) && toks[i + 1]?.word && hidden.has(i + 1)
      if (!nextHidden) { out += '}}'; open = false }
    }
    out += tk.t
  })
  if (open) out += '}}'
  return out
}

// ---------- versão pendente ----------
export type PendingDiff = { provision: TProvision; change: 'novo' | 'alterado' | 'removido'; before: string; after: string; where: string }
export function pendingDiffs(ps: TProvision[]): PendingDiff[] {
  const map = byId(ps)
  return ps.filter((p) => p.pendingChange && !p.deletedAt).sort((a, b) => a.order - b.order).map((p) => ({
    provision: p, change: p.pendingChange!, where: isHeading(p) ? [p.label, p.heading].filter(Boolean).join(' – ') : fullLabel(p, map),
    before: p.pendingChange === 'novo' ? '' : p.text, after: p.pendingChange === 'removido' ? '' : (p.pendingText ?? ''),
  }))
}

/** Aplica a versão pendente a um dispositivo (devolve a nova linha, ou null se ele saiu da norma). */
export function applyPending(p: TProvision, now: string): TProvision {
  if (!p.pendingChange) return p
  const { pendingChange, pendingText, pendingNote, ...rest } = p
  if (pendingChange === 'removido') return { ...rest, deletedAt: now, updatedAt: now, changedAt: now }
  const text = pendingText ?? ''
  return { ...rest, text, note: pendingNote || undefined, revoked: text === '(Revogado)' || text === '(Revogados)' || undefined, updatedAt: now, changedAt: now }
}
