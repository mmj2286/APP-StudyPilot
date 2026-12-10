import { db } from '../data/db'
import { getDevice, saveDevice } from '../data/device'
import { GitHubStore, type RemoteStore } from './github'
import { syncOnce, syncState, type SyncResult } from './engine'
import { SYNC_TABLES } from './shards'

const DEBOUNCE_MS = 5000

type Listener = (s: SyncStatus) => void
export type SyncStatus = { running: boolean; lastSyncAt?: string; lastError?: string; enabled: boolean }

let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<SyncResult | null> | null = null
let again = false
const listeners = new Set<Listener>()
let status: SyncStatus = { running: false, enabled: false }

function emit(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch }
  for (const l of listeners) l(status)
}

export function onSyncStatus(l: Listener): () => void {
  listeners.add(l)
  l(status)
  return () => listeners.delete(l)
}

/** Permite trocar o GitHub real por um falso nos testes. */
export let makeRemote: (cfg: NonNullable<Awaited<ReturnType<typeof getDevice>>['sync']>) => RemoteStore = (cfg) => new GitHubStore(cfg)
export function setRemoteFactory(f: typeof makeRemote) {
  makeRemote = f
}

/** Sincroniza agora (se ativada). Pedidos durante uma rodada geram mais uma rodada no fim. */
export async function syncNow(): Promise<SyncResult | null> {
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    const device = await getDevice()
    emit({ enabled: !!device.sync?.enabled, lastSyncAt: device.lastSyncAt, lastError: device.lastError })
    if (!device.sync?.enabled || !device.sync.token) return null
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null
    emit({ running: true })
    try {
      const r = await syncOnce(makeRemote(device.sync))
      const d = await getDevice()
      emit({ running: false, lastSyncAt: d.lastSyncAt, lastError: undefined })
      return r
    } catch (e) {
      const msg = (e as Error).message || 'Falha na sincronização.'
      await saveDevice({ lastError: msg })
      emit({ running: false, lastError: msg })
      return null
    }
  })()
  try {
    return await running
  } finally {
    running = null
    if (again) {
      again = false
      scheduleSync()
    }
  }
}

export function scheduleSync(delay = DEBOUNCE_MS) {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = undefined
    void syncNow()
  }, delay)
}

let started = false
/** Liga os gatilhos: abrir o app, voltar para ele, reconectar e qualquer alteração local. */
export function startSyncController() {
  if (started) return
  started = true
  const touch = () => {
    if (!syncState.applyingRemote) scheduleSync()
  }
  for (const t of SYNC_TABLES) {
    const table = db.table_(t)
    table.hook('creating', touch)
    table.hook('updating', touch)
    table.hook('deleting', touch)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
    else if (timer) {
      clearTimeout(timer)
      timer = undefined
      void syncNow() // envia antes de o aparelho suspender o app
    }
  })
  window.addEventListener('online', () => void syncNow())
  void syncNow()
}
