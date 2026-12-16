/**
 * Índice de confiança (RF-14, TD-36): função pura que cruza a confiança informada antes da resposta com o resultado.
 * Confiança: 1 Chutei · 2 Tenho dúvida · 3 Razoavelmente seguro · 4 Certeza. Alta = 3 ou 4.
 */
export type Conf = 1 | 2 | 3 | 4
export const CONF_LEVELS: Conf[] = [1, 2, 3, 4]
export const CONF_LABEL: Record<Conf, string> = { 1: 'Chutei', 2: 'Tenho dúvida', 3: 'Razoavelmente seguro', 4: 'Certeza' }
export const CONF_SHORT: Record<Conf, string> = { 1: 'Chutei', 2: 'Dúvida', 3: 'Seguro', 4: 'Certeza' }

export type Quadrant = 'dominio' | 'fragil' | 'lacuna' | 'ilusao'
export const QUADRANTS: Quadrant[] = ['dominio', 'fragil', 'lacuna', 'ilusao']
export const QUAD_LABEL: Record<Quadrant, string> = {
  dominio: 'Domínio', fragil: 'Acerto frágil', lacuna: 'Lacuna conhecida', ilusao: 'Ilusão de domínio',
}
export const QUAD_HINT: Record<Quadrant, string> = {
  dominio: 'Acertou com segurança.',
  fragil: 'Acertou sem segurança: ainda não domina — volta logo para revisão.',
  lacuna: 'Errou e sabia que não sabia: estude e revise.',
  ilusao: 'Errou achando que sabia: o mais perigoso na prova — prioridade máxima.',
}

export const isHigh = (c: number) => c >= 3
/** Acerto: cartão = qualquer nota exceto "Errei"; questão = nota 3 (registro do treino/simulado). */
export const isCorrect = (rating: number) => rating > 1

export function quadrant(correct: boolean, conf: number): Quadrant {
  if (correct) return isHigh(conf) ? 'dominio' : 'fragil'
  return isHigh(conf) ? 'ilusao' : 'lacuna'
}

/** Nota máxima registrada num cartão conforme a confiança: Chutei → Difícil (2); Dúvida → Bom (3). */
export function capGrade<G extends number>(grade: G, conf?: number): G {
  if (conf === 1) return Math.min(grade, 2) as G
  if (conf === 2) return Math.min(grade, 3) as G
  return grade
}

/** Probabilidade de acerto que cada nível de confiança "promete" (para medir a calibração). */
export const EXPECTED: Record<Conf, number> = { 1: 0.25, 2: 0.5, 3: 0.75, 4: 0.95 }

export type CLog = { cardId: string; reviewedAt: string; rating: number; confidence?: number; deletedAt?: string }
export type LevelStat = { conf: Conf; n: number; correct: number; acc: number | null; expected: number }
export type Calibration = {
  n: number
  quadrants: Record<Quadrant, number>
  levels: LevelStat[]
  /** acerto real − acerto prometido, ponderado pelo nº de respostas (negativo = excesso de confiança) */
  bias: number | null
}

export function calibrate(logs: CLog[]): Calibration {
  const quadrants = { dominio: 0, fragil: 0, lacuna: 0, ilusao: 0 } as Record<Quadrant, number>
  const lv = new Map<Conf, { n: number; correct: number }>(CONF_LEVELS.map((c) => [c, { n: 0, correct: 0 }]))
  let n = 0
  for (const l of logs) {
    if (l.deletedAt || !l.confidence) continue
    const c = l.confidence as Conf
    const ok = isCorrect(l.rating)
    n++
    quadrants[quadrant(ok, c)]++
    const s = lv.get(c)!
    s.n++
    if (ok) s.correct++
  }
  const levels = CONF_LEVELS.map((conf) => {
    const s = lv.get(conf)!
    return { conf, n: s.n, correct: s.correct, acc: s.n ? s.correct / s.n : null, expected: EXPECTED[conf] }
  })
  const bias = n ? levels.reduce((a, l) => a + (l.n ? (l.acc! - l.expected) * l.n : 0), 0) / n : null
  return { n, quadrants, levels, bias }
}

/** Situação atual de cada cartão/questão pela última resposta com confiança. */
export type ConfFlags = { illusion: Set<string>; fragile: Set<string> }

/**
 * illusion: o último erro foi com confiança alta e ainda não houve acerto com confiança alta depois dele.
 * fragile: a última resposta (nos últimos `fragileDays` dias) foi acerto com Chutei/Dúvida.
 */
export const FRAGILE_DAYS = 14
export function confFlags(logs: CLog[], now: Date, fragileDays = FRAGILE_DAYS): ConfFlags {
  const by = new Map<string, CLog[]>()
  for (const l of logs) {
    if (l.deletedAt) continue
    const a = by.get(l.cardId)
    if (a) a.push(l)
    else by.set(l.cardId, [l])
  }
  const since = new Date(now.getTime() - fragileDays * 86400_000).toISOString()
  const illusion = new Set<string>()
  const fragile = new Set<string>()
  for (const [id, list] of by) {
    list.sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))
    const lastErr = [...list].reverse().find((l) => !isCorrect(l.rating))
    if (lastErr?.confidence && isHigh(lastErr.confidence)) {
      const fixed = list.some((l) => l.reviewedAt > lastErr.reviewedAt && isCorrect(l.rating) && l.confidence !== undefined && isHigh(l.confidence))
      if (!fixed) illusion.add(id)
    }
    const last = list[list.length - 1]!
    if (last.reviewedAt >= since && isCorrect(last.rating) && last.confidence !== undefined && !isHigh(last.confidence)) fragile.add(id)
  }
  return { illusion, fragile }
}
