import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Cloud, CloudOff, RefreshCw } from 'lucide-react'
import { Card } from '../../ui/Page'
import { getDevice, saveDevice } from '../../data/device'
import { GitHubStore } from '../../sync/github'
import { onSyncStatus, syncNow, type SyncStatus } from '../../sync/controller'
import { formatDateTime } from '../../lib/labels'

const btn = 'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-[0.95rem] font-semibold'
const input = 'mt-1 block min-h-[44px] w-full rounded-lg border border-line bg-paper px-3 text-[0.95rem]'

export function maskToken(t: string) {
  return t.length <= 8 ? '••••' : `${t.slice(0, 4)}••••${t.slice(-4)}`
}

/** Ajustes → Sincronização: mesmo ambiente no celular e no computador, via repositório privado no GitHub. */
export function SyncCard() {
  const device = useLiveQuery(getDevice, [])
  const [status, setStatus] = useState<SyncStatus | null>(null)
  const [owner, setOwner] = useState('mmj2286')
  const [repo, setRepo] = useState('studypilot-dados')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => onSyncStatus(setStatus), [])
  useEffect(() => {
    if (device?.sync) {
      setOwner(device.sync.owner)
      setRepo(device.sync.repo)
    }
  }, [device?.sync?.owner, device?.sync?.repo])

  const enabled = !!device?.sync?.enabled

  async function onActivate() {
    setError('')
    const cfg = { owner: owner.trim(), repo: repo.trim(), branch: 'main', token: token.trim() }
    if (!cfg.owner || !cfg.repo || !cfg.token) return setError('Preencha usuário, repositório e chave de acesso.')
    setBusy(true)
    const check = await new GitHubStore(cfg).checkAccess()
    if (!check.ok) {
      setBusy(false)
      return setError(check.error)
    }
    if (!check.private) {
      setBusy(false)
      return setError('Este repositório é público. Use um repositório PRIVADO para os seus dados.')
    }
    await saveDevice({ sync: { ...cfg, enabled: true }, lastError: undefined })
    setToken('')
    await syncNow()
    setBusy(false)
  }

  async function onDisable() {
    if (!window.confirm('Desligar a sincronização neste aparelho? A chave será apagada daqui; seus dados continuam no aparelho e no GitHub.')) return
    await saveDevice({ sync: undefined, seen: {}, resetId: undefined, lastError: undefined, forcePush: false })
  }

  return (
    <Card className="mb-6">
      {enabled ? (
        <>
          <p className="flex items-center gap-2 text-sm font-medium text-navy"><Cloud size={18} aria-hidden /> Ligada — {device!.sync!.owner}/{device!.sync!.repo}</p>
          <p className="mt-1 text-sm text-muted">
            Última sincronização: <span className="font-medium text-ink">{status?.running ? 'sincronizando…' : formatDateTime(status?.lastSyncAt ?? device?.lastSyncAt)}</span>
          </p>
          <p className="mt-1 text-xs text-muted">Chave: {maskToken(device!.sync!.token)} (fica só neste aparelho)</p>
          {(status?.lastError ?? device?.lastError) && (
            <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{status?.lastError ?? device?.lastError}</p>
          )}
          <button type="button" disabled={status?.running} onClick={() => void syncNow()} className={`${btn} mt-3 bg-navy text-paper disabled:opacity-60`}>
            <RefreshCw size={18} aria-hidden className={status?.running ? 'animate-spin' : ''} /> Sincronizar agora
          </button>
          <button type="button" onClick={onDisable} className="mt-2 min-h-[44px] w-full text-sm font-medium text-muted">Desligar neste aparelho</button>
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 text-sm text-muted"><CloudOff size={18} aria-hidden className="shrink-0" /> Desligada. Ligue em cada aparelho com a mesma chave para ter o mesmo ambiente no celular e no computador.</p>
          <label className="mt-3 block text-sm font-medium">Usuário do GitHub<input className={input} value={owner} onChange={(e) => setOwner(e.target.value)} autoCapitalize="none" autoCorrect="off" /></label>
          <label className="mt-3 block text-sm font-medium">Repositório privado<input className={input} value={repo} onChange={(e) => setRepo(e.target.value)} autoCapitalize="none" autoCorrect="off" /></label>
          <label className="mt-3 block text-sm font-medium">Chave de acesso (token)
            <input className={input} type="password" value={token} onChange={(e) => setToken(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off" placeholder="github_pat_…" />
          </label>
          {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{error}</p>}
          <button type="button" disabled={busy} onClick={onActivate} className={`${btn} mt-3 bg-navy text-paper disabled:opacity-60`}>
            {busy ? 'Testando…' : 'Testar e ativar'}
          </button>
        </>
      )}
    </Card>
  )
}
