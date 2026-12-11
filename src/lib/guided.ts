import { useEffect, useState, useSyncExternalStore } from 'react'
import { splitDay, localDate, type BlockKey } from '../domain/day'
import { addSession } from '../data/sessions'

/**
 * Sessão guiada do dia (E5). Fica só neste aparelho (localStorage); cada bloco concluído vira uma
 * StudySession, que sincroniza. O cronômetro é calculado por horários, então continua certo
 * mesmo se você abrir o resumo, os cartões ou fechar o app.
 */
export type GBlock = { key: BlockKey; plannedMin: number; accSec: number; done: boolean; startedAt?: string }
export type Guided = { date: string; totalMin: number; blocks: GBlock[]; current: number; runningSince: number | null; itemCode?: string; planItemId?: string }

const KEY = 'studypilot.guided'
let mem: Guided | null = null
const listeners = new Set<() => void>()

function read(): Guided | null {
  try {
    const raw = localStorage.getItem(KEY)
    mem = raw ? (JSON.parse(raw) as Guided) : null
  } catch {
    /* armazenamento indisponível: fica em memória */
  }
  return mem
}
let snapshot: Guided | null = read()
function write(g: Guided | null) {
  mem = g
  snapshot = g
  try {
    if (g) localStorage.setItem(KEY, JSON.stringify(g))
    else localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
}

export function getGuided(): Guided | null {
  const g = snapshot
  return g && g.date === localDate(new Date().toISOString()) ? g : null
}

export function startGuided(totalMin: number, item?: { itemCode?: string; planItemId?: string }) {
  const blocks: GBlock[] = splitDay(totalMin).map((b) => ({ key: b.key, plannedMin: b.min, accSec: 0, done: false }))
  blocks[0]!.startedAt = new Date().toISOString()
  write({ date: localDate(new Date().toISOString()), totalMin, blocks, current: 0, runningSince: Date.now(), ...item })
}

export function blockElapsedSec(g: Guided, i: number, now = Date.now()) {
  const b = g.blocks[i]!
  return b.accSec + (g.current === i && g.runningSince ? Math.floor((now - g.runningSince) / 1000) : 0)
}

export function pauseGuided() {
  const g = getGuided()
  if (!g || !g.runningSince) return
  const blocks = g.blocks.map((b, i) => (i === g.current ? { ...b, accSec: blockElapsedSec(g, i) } : b))
  write({ ...g, blocks, runningSince: null })
}

export function resumeGuided() {
  const g = getGuided()
  if (!g || g.runningSince || g.current >= g.blocks.length) return
  const blocks = g.blocks.map((b, i) => (i === g.current && !b.startedAt ? { ...b, startedAt: new Date().toISOString() } : b))
  write({ ...g, blocks, runningSince: Date.now() })
}

/** Conclui o bloco atual (grava a sessão de estudo) e começa o próximo. */
export async function completeBlock() {
  const g = getGuided()
  if (!g || g.current >= g.blocks.length) return
  const i = g.current
  const sec = blockElapsedSec(g, i)
  const b = g.blocks[i]!
  const end = new Date().toISOString()
  if (sec >= 60) {
    await addSession({ start: b.startedAt ?? end, end, durationMin: Math.round(sec / 60), block: b.key, itemCode: g.itemCode, planItemId: g.planItemId })
  }
  const blocks = g.blocks.map((x, k) => (k === i ? { ...x, accSec: sec, done: true } : x))
  const next = i + 1
  if (blocks[next]) blocks[next] = { ...blocks[next]!, startedAt: end }
  write({ ...g, blocks, current: next, runningSince: blocks[next] ? Date.now() : null })
}

export function addExtra(min = 30) {
  const g = getGuided()
  if (!g) return
  const blocks = [...g.blocks, { key: 'extra' as BlockKey, plannedMin: min, accSec: 0, done: false, startedAt: new Date().toISOString() }]
  write({ ...g, blocks, current: blocks.length - 1, runningSince: Date.now() })
}

/** Encerra o dia: grava o bloco em andamento (se ≥ 1 min) e limpa a sessão guiada. */
export async function endGuided() {
  const g = getGuided()
  if (g && g.current < g.blocks.length && blockElapsedSec(g, g.current) >= 60) await completeBlock()
  write(null)
}

export function useGuided(): Guided | null {
  const g = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => snapshot, () => null)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!g?.runningSince) return
    const t = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(t)
  }, [g?.runningSince])
  return g && g.date === localDate(new Date().toISOString()) ? g : null
}

export const fmtClock = (sec: number) => {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Para testes. */
export function __resetGuided() {
  write(null)
}
