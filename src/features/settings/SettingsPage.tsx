import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, History, ShieldCheck, Upload } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { exportBackup, listSnapshots, restoreBackup, restoreSnapshot, validateBackup, type ValidationResult } from '../../data/backup'
import { DEFAULT_SETTINGS, getMeta, getSettings, requestPersistence, saveSettings } from '../../data/settings'
import { saveFile } from '../../lib/download'
import { TABLE_LABELS, formatDateTime } from '../../lib/labels'
import type { TableName } from '../../schemas/entities'
import { SyncCard } from './SyncCard'
import { getDevice } from '../../data/device'

const btn = 'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-[0.95rem] font-semibold'

export function SettingsPage() {
  const meta = useLiveQuery(getMeta, [])
  const settings = useLiveQuery(getSettings, []) ?? DEFAULT_SETTINGS
  const snapshots = useLiveQuery(listSnapshots, []) ?? []
  const syncOn = useLiveQuery(async () => !!(await getDevice()).sync?.enabled, []) ?? false
  const [persist, setPersist] = useState<string>('')
  const [msg, setMsg] = useState<{ kind: 'ok' | 'erro'; text: string } | null>(null)
  const [pending, setPending] = useState<Extract<ValidationResult, { ok: true }> | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    requestPersistence().then(setPersist)
  }, [])

  async function onExport() {
    const { fileName, json } = await exportBackup()
    const r = await saveFile(fileName, json)
    setMsg(r === 'cancelled' ? { kind: 'erro', text: 'Exportação cancelada.' } : { kind: 'ok', text: `Backup gerado: ${fileName}` })
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const v = validateBackup(await f.text())
    if (!v.ok) {
      setPending(null)
      setMsg({ kind: 'erro', text: v.error })
    } else {
      setMsg(null)
      setPending(v)
    }
  }

  async function onConfirmRestore() {
    if (!pending) return
    await restoreBackup(pending.data)
    setPending(null)
    setMsg({ kind: 'ok', text: 'Backup restaurado. Uma cópia do estado anterior foi guardada abaixo, em "Cópias automáticas".' })
  }

  async function onUndo(id: string) {
    if (!window.confirm('Voltar para esta cópia? Os dados atuais serão substituídos (e também guardados como cópia).')) return
    await restoreSnapshot(id)
    setMsg({ kind: 'ok', text: 'Dados restaurados a partir da cópia automática.' })
  }

  return (
    <Page title="Ajustes e backup" purpose="Mantenha o mesmo ambiente no celular e no computador e guarde cópias de segurança.">
      {msg && (
        <p role="status" className={`mb-4 rounded-xl px-4 py-3 text-sm ${msg.kind === 'ok' ? 'bg-navy-soft text-navy' : 'bg-red-50 text-bad'}`}>{msg.text}</p>
      )}

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Sincronização</h2>
      <SyncCard />

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Backup</h2>
      <Card className="mb-3">
        <p className="text-sm text-muted">Último backup: <span className="font-medium text-ink">{formatDateTime(meta?.lastExportAt)}</span></p>
        <button type="button" onClick={onExport} className={`${btn} mt-3 bg-navy text-paper`}>
          <Download size={19} aria-hidden /> Exportar backup
        </button>
        <p className="mt-2 text-xs text-muted">No iPhone, escolha "Salvar em Arquivos" (de preferência no iCloud Drive).</p>
      </Card>

      <Card className="mb-6">
        <p className="text-sm text-muted">Restaurar substitui todos os dados deste aparelho pelos do arquivo. Antes, o app guarda uma cópia automática.</p>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onPick} aria-label="Arquivo de backup" />
        <button type="button" onClick={() => fileRef.current?.click()} className={`${btn} mt-3 border border-line bg-card text-navy`}>
          <Upload size={19} aria-hidden /> Restaurar backup…
        </button>

        {pending && (
          <div className="mt-4 rounded-xl border border-amber/40 bg-amber/5 p-4" role="dialog" aria-label="Confirmar restauração">
            <p className="text-sm font-medium">Backup de {formatDateTime(pending.data.exportedAt)} contém:</p>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-muted">
              {Object.entries(pending.counts).filter(([k]) => k !== 'meta').map(([k, n]) => (
                <li key={k}>{TABLE_LABELS[k as TableName]}: <span className="text-ink">{n}</span></li>
              ))}
            </ul>
            {syncOn && <p className="mt-3 text-sm font-medium text-bad">A sincronização está ligada: os dados restaurados também substituirão os dos outros aparelhos.</p>}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setPending(null)} className={`${btn} border border-line bg-card text-ink`}>Cancelar</button>
              <button type="button" onClick={onConfirmRestore} className={`${btn} bg-bad text-white`}>Substituir dados</button>
            </div>
          </div>
        )}
      </Card>

      {snapshots.length > 0 && (
        <>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Cópias automáticas</h2>
          <Card className="mb-6 p-0">
            <ul className="divide-y divide-line">
              {snapshots.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="text-sm"><p className="font-medium">{formatDateTime(s.createdAt)}</p><p className="text-muted">{s.reason}</p></div>
                  <button type="button" onClick={() => onUndo(s.id)} className="flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-sm font-medium text-navy">
                    <History size={16} aria-hidden /> Voltar
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Seu ritmo de estudo</h2>
      <Card className="mb-6 space-y-4">
        <NumberField label="Horas por dia" hint="O app monta o dia dentro desse tempo." value={settings.hoursPerDay} step={0.5} min={0.5} max={12}
          onChange={(v) => saveSettings({ hoursPerDay: v })} />
        <NumberField label="Cartões novos por dia" hint="Mais novos hoje = mais revisões nos próximos dias." value={settings.newCardsPerDay} step={5} min={0} max={200}
          onChange={(v) => saveSettings({ newCardsPerDay: v })} />
        <NumberField label="Retenção desejada (%)" hint="90% é o equilíbrio recomendado entre lembrar e o volume de revisões." value={Math.round(settings.desiredRetention * 100)} step={1} min={85} max={95}
          onChange={(v) => saveSettings({ desiredRetention: v / 100 })} />
        <NumberField label="Lembrete de backup (dias)" hint="Aviso na tela Hoje quando o backup estiver antigo." value={settings.backupReminderDays} step={1} min={1} max={60}
          onChange={(v) => saveSettings({ backupReminderDays: v })} />
        <p className="text-sm text-muted">Início do plano: <span className="font-medium text-ink">04/01/2027</span></p>
      </Card>

      <p className="flex items-center gap-2 text-xs text-muted">
        <ShieldCheck size={15} aria-hidden />
        Armazenamento: {persist === 'persistente' ? 'protegido contra limpeza automática' : persist === 'nao_garantido' ? 'sem garantia — instale o app na Tela de Início e faça backups' : 'verificando…'}
      </p>
      <p className="mt-2 text-xs text-muted">Versão {__APP_VERSION__} · etapa {__APP_STAGE__} · publicada em {formatDateTime(__BUILD_DATE__)}</p>
    </Page>
  )
}

/** Converte o texto digitado (aceita vírgula do teclado do iPhone) e limita ao intervalo permitido. */
export function parseNumberInput(text: string, min: number, max: number, step: number): number | null {
  const v = Number(text.trim().replace(',', '.'))
  if (text.trim() === '' || Number.isNaN(v)) return null
  const stepped = Math.round(v / step) * step
  return Math.min(max, Math.max(min, Number(stepped.toFixed(2))))
}

const fmt = (v: number) => String(v).replace('.', ',')

/**
 * Campo numérico com − e + (fácil no celular). O texto é editado livremente e só é salvo
 * ao sair do campo ou tocar em OK — antes, apagar o número para digitar outro era bloqueado.
 */
function NumberField({ label, hint, value, onChange, step, min, max }: { label: string; hint: string; value: number; onChange: (v: number) => void; step: number; min: number; max: number }) {
  const [draft, setDraft] = useState(fmt(value))
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (!editing) setDraft(fmt(value))
  }, [value, editing])

  function commit(text = draft) {
    setEditing(false)
    const v = parseNumberInput(text, min, max, step)
    if (v === null) return setDraft(fmt(value))
    setDraft(fmt(v))
    if (v !== value) onChange(v)
  }
  function bump(dir: 1 | -1) {
    const v = parseNumberInput(String(value + dir * step), min, max, step)
    if (v !== null && v !== value) onChange(v)
  }
  const stepBtn = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-card text-xl font-semibold text-navy disabled:opacity-40'

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={`nf-${label}`} className="text-[0.95rem] font-medium">{label}</label>
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label={`Diminuir ${label}`} disabled={value <= min} onClick={() => bump(-1)} className={stepBtn}>−</button>
          <input id={`nf-${label}`} type="text" inputMode="decimal" enterKeyHint="done" value={draft}
            onFocus={(e) => { setEditing(true); e.currentTarget.select() }}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => commit()}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            className="h-11 w-16 rounded-lg border border-line bg-paper px-2 text-center text-base" />
          <button type="button" aria-label={`Aumentar ${label}`} disabled={value >= max} onClick={() => bump(1)} className={stepBtn}>+</button>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">{hint} <span className="whitespace-nowrap">(de {fmt(min)} a {fmt(max)})</span></p>
    </div>
  )
}
