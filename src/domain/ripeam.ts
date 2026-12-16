/**
 * RIPEAM visual (RF-17, TD-39): função pura que decide o que um observador vê de cada lado e busca situações
 * pelas luzes/marcas vistas. O conteúdo (situações, regras, explicações) vem só do repositório privado.
 */
import { z } from 'zod'

export const COLORS = ['W', 'R', 'G', 'Y', 'B'] as const
export type Color = (typeof COLORS)[number]
export const COLOR_LABEL: Record<Color, string> = { W: 'branca', R: 'encarnada', G: 'verde', Y: 'amarela', B: 'azul' }
export const COLOR_HEX: Record<Color, string> = { W: '#fffbe6', R: '#ff4d4d', G: '#3ddc84', Y: '#ffc933', B: '#4da3ff' }

export const SHAPES = ['esfera', 'cone-cima', 'cone-baixo', 'losango', 'ampulheta', 'cilindro'] as const
export type Shape = (typeof SHAPES)[number]
export const SHAPE_LABEL: Record<Shape, string> = {
  esfera: 'esfera', 'cone-cima': 'cone com vértice para cima', 'cone-baixo': 'cone com vértice para baixo',
  losango: 'dois cones unidos pela base', ampulheta: 'dois cones unidos pelo vértice', cilindro: 'cilindro',
}

const Col = z.enum(COLORS)
export const RipeamData = z.object({
  rule: z.string(),
  group: z.enum(['propulsao', 'reboque', 'vela', 'pesca', 'restrita', 'calado', 'praticagem', 'fundeada', 'outros']),
  /** comprimento: faixa em que a situação vale (m) */
  minL: z.number().optional(), maxL: z.number().optional(),
  night: z.object({
    mastro: z.number().int().min(0).max(3).default(0),
    mastroRe: z.boolean().default(false),
    bordos: z.boolean().default(false),
    alcancado: z.boolean().default(false),
    reboque: z.boolean().default(false),
    /** luzes circulares em linha vertical, de cima para baixo */
    stack: z.array(Col).default([]),
    /** luzes circulares só de um bordo (dragagem/operação submarina), de cima para baixo */
    stackBB: z.array(Col).default([]),
    stackBE: z.array(Col).default([]),
    /** luzes de fundeio: circular branca a vante (mais alta) e a ré */
    anchorAv: z.boolean().default(false),
    anchorAr: z.boolean().default(false),
    /** luzes circulares intermitentes */
    flashing: z.array(Col).default([]),
    /** circular branca única (embarcação pequena) */
    allRoundWhite: z.boolean().default(false),
  }),
  day: z.object({
    shapes: z.array(z.enum(SHAPES)).default([]),
    shapesBB: z.array(z.enum(SHAPES)).default([]),
    shapesBE: z.array(z.enum(SHAPES)).default([]),
    /** marca a vante (fundeada) / na proa (vela e motor) */
    bow: z.array(z.enum(SHAPES)).default([]),
    flagA: z.boolean().default(false),
    note: z.string().optional(),
  }).optional(),
  sounds: z.array(z.object({ when: z.string(), pattern: z.string(), interval: z.string().optional() })).default([]),
  explain: z.string(),
  memo: z.string().optional(),
  keywords: z.array(z.string()).default([]),
})
export type TRipeam = z.infer<typeof RipeamData>
export type RipeamEntry = { id: string; title: string; itemCode: string; locator: string; d: TRipeam }

export type Aspect = 'proa' | 'BE' | 'popa' | 'BB'
export const ASPECTS: Aspect[] = ['proa', 'BE', 'popa', 'BB']
export const ASPECT_LABEL: Record<Aspect, string> = { proa: 'de frente (pela proa)', BE: 'por boreste', popa: 'por ré (pela popa)', BB: 'por bombordo' }

/** Uma luz como o observador a vê: posição na tela (x −1..1, y altura) e cor. */
export type SeenLight = { x: number; y: number; c: Color; flash?: boolean; kind: string }

/**
 * Setores (Regra 21): mastro 225° pela proa; bordos 112,5° cada; alcançado/reboque 135° pela popa; circular 360°.
 * x: no través, a proa fica à direita de quem olha por boreste e à esquerda de quem olha por bombordo.
 */
export function seenLights(n: TRipeam['night'], a: Aspect): SeenLight[] {
  const out: SeenLight[] = []
  // posição longitudinal (−1 popa … +1 proa) e lateral (−1 BB … +1 BE) → x da tela
  const X = (lon: number, lat: number) => (a === 'BE' ? lon : a === 'BB' ? -lon : a === 'proa' ? -lat : lat)
  const fwd = a !== 'popa', aft = a === 'popa'
  if (n.allRoundWhite) out.push({ x: X(0.2, 0), y: 3, c: 'W', kind: 'circular branca' })
  if (fwd) {
    for (let i = 0; i < n.mastro; i++) out.push({ x: X(0.45, 0), y: 3 + i * 0.8, c: 'W', kind: 'mastro' })
    if (n.mastroRe) out.push({ x: X(-0.3, 0), y: 3 + Math.max(n.mastro, 1) * 0.8 + 0.6, c: 'W', kind: 'mastro de ré' })
  }
  if (n.bordos) {
    if (a === 'proa' || a === 'BE') out.push({ x: X(0.15, 1), y: 1.6, c: 'G', kind: 'bordo BE' })
    if (a === 'proa' || a === 'BB') out.push({ x: X(0.15, -1), y: 1.6, c: 'R', kind: 'bordo BB' })
  }
  if (aft) {
    if (n.alcancado) out.push({ x: X(-1, 0), y: 1.3, c: 'W', kind: 'alcançado' })
    if (n.reboque) out.push({ x: X(-1, 0), y: 2.1, c: 'Y', kind: 'reboque' })
  }
  // luzes só de um bordo (lais da verga): no través aparecem um pouco deslocadas para não se sobreporem à coluna central
  const sides = n.stackBB.length + n.stackBE.length > 0
  const topMast = n.mastroRe ? 3 + Math.max(n.mastro, 1) * 0.8 + 0.6 : n.mastro > 0 ? 3 + (n.mastro - 1) * 0.8 : 0
  // coluna acima das luzes de mastro para não se sobreporem quando vistas de frente
  const base = Math.max(sides ? 2.4 + 0.8 * Math.max(n.stackBB.length, n.stackBE.length) - 0.4 : 2.4, topMast ? topMast + 0.8 : 0)
  n.stack.forEach((c, i) => out.push({ x: X(0, 0), y: base + (n.stack.length - 1 - i) * 0.8, c, kind: 'circular' }))
  n.stackBB.forEach((c, i) => out.push({ x: X(-0.14, -0.9), y: 2.2 + (n.stackBB.length - 1 - i) * 0.8, c, kind: 'circular BB' }))
  n.stackBE.forEach((c, i) => out.push({ x: X(0.14, 0.9), y: 2.2 + (n.stackBE.length - 1 - i) * 0.8, c, kind: 'circular BE' }))
  if (n.anchorAv) out.push({ x: X(0.95, 0), y: 2.6, c: 'W', kind: 'fundeio vante' })
  if (n.anchorAr) out.push({ x: X(-0.95, 0), y: 1.5, c: 'W', kind: 'fundeio ré' })
  n.flashing.forEach((c, i) => out.push({ x: X(-0.1, 0), y: 4.6 + i * 0.6, c, flash: true, kind: 'intermitente' }))
  return out
}

/** Descrição em texto do que se vê (para leitor de tela e para conferir). */
export function describeSeen(lights: SeenLight[]): string {
  if (!lights.length) return 'nenhuma luz visível'
  const PL: Record<Color, string> = { W: 'brancas', R: 'encarnadas', G: 'verdes', Y: 'amarelas', B: 'azuis' }
  const count = new Map<string, { c: Color; flash: boolean; n: number }>()
  for (const l of lights) { const k = `${l.c}${l.flash ? '*' : ''}`; const x = count.get(k); if (x) x.n++; else count.set(k, { c: l.c, flash: !!l.flash, n: 1 }) }
  return [...count.values()].map(({ c, flash, n }) => `${n} ${n > 1 ? PL[c] : COLOR_LABEL[c]}${flash ? (n > 1 ? ' intermitentes' : ' intermitente') : ''}`).join(', ')
}

/** Busca visual: situações cuja coluna de luzes circulares (de cima para baixo) é a sequência informada. */
export function matchStack(list: RipeamEntry[], seq: Color[], opts: { bordos?: boolean; mastro?: boolean } = {}) {
  return list.filter((e) => {
    const n = e.d.night
    const cols = [n.stack, n.stackBB, n.stackBE]
    if (seq.length && !cols.some((s) => s.join('') === seq.join(''))) return false
    if (opts.bordos !== undefined && n.bordos !== opts.bordos) return false
    if (opts.mastro !== undefined && (n.mastro > 0 || n.mastroRe) !== opts.mastro) return false
    return true
  })
}
/** Busca visual de dia: marcas em linha vertical (de cima para baixo). */
export function matchShapes(list: RipeamEntry[], seq: Shape[]) {
  if (!seq.length) return list.filter((e) => e.d.day)
  return list.filter((e) => e.d.day && [e.d.day.shapes, e.d.day.shapesBB, e.d.day.shapesBE, e.d.day.bow].some((s) => s.join('|') === seq.join('|')))
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** Busca por situação: todas as palavras precisam aparecer no título, regra, palavras-chave ou explicação. */
export function searchText(list: RipeamEntry[], q: string) {
  const words = norm(q).split(/\s+/).filter((w) => w.length > 1)
  if (!words.length) return list
  return list.filter((e) => {
    const hay = norm([e.title, e.d.rule, e.d.keywords.join(' '), e.d.explain, e.d.memo ?? ''].join(' '))
    return words.every((w) => hay.includes(w))
  })
}

/** Uma questão do quiz: noite (aspecto) ou dia, com 4 alternativas do mesmo grupo quando possível. */
export type QuizQ = { entry: RipeamEntry; mode: 'noite' | 'dia' | 'som'; aspect: Aspect; options: RipeamEntry[] }
export function makeQuiz(target: RipeamEntry, all: RipeamEntry[], rand: () => number): QuizQ {
  const modes: QuizQ['mode'][] = ['noite', 'noite']
  if (target.d.day && (target.d.day.shapes.length || target.d.day.bow.length || target.d.day.shapesBB.length)) modes.push('dia')
  if (target.d.sounds.length) modes.push('som')
  const aspects = ASPECTS.filter((a) => seenLights(target.d.night, a).length > 0)
  if (!aspects.length) modes.splice(0, 2)
  const mode = modes.length ? modes[Math.floor(rand() * modes.length)]! : 'noite'
  const aspect = aspects[Math.floor(rand() * aspects.length)] ?? 'proa'
  const sig = (e: RipeamEntry) => (mode === 'som' ? e.d.sounds.map((s) => s.pattern).join('/') : mode === 'dia' ? JSON.stringify(e.d.day ?? {}) : JSON.stringify(seenLights(e.d.night, aspect).map((l) => [l.c, l.kind]).sort()))
  const mine = sig(target)
  const pool = all.filter((e) => e.id !== target.id && sig(e) !== mine && (mode !== 'som' || e.d.sounds.length > 0) && (mode !== 'dia' || !!e.d.day))
  const same = pool.filter((e) => e.d.group === target.d.group)
  const pick: RipeamEntry[] = []
  const take = (from: RipeamEntry[]) => { const c = [...from]; while (c.length && pick.length < 3) { const i = Math.floor(rand() * c.length); const [x] = c.splice(i, 1); if (!pick.some((p) => p.title === x!.title)) pick.push(x!) } }
  take(same); take(pool)
  const options = [...pick, target]
  for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [options[i], options[j]] = [options[j]!, options[i]!] }
  return { entry: target, mode, aspect, options }
}

/** Outras situações que usam o mesmo apito (para memorizar o grupo). */
export function sameSound(target: RipeamEntry, all: RipeamEntry[]): RipeamEntry[] {
  const p = target.d.sounds[0]?.pattern
  return p ? all.filter((e) => e.id !== target.id && e.d.sounds.some((s) => s.pattern === p)) : []
}
