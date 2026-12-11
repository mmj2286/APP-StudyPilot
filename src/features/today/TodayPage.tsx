import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { HardDriveDownload, Play, Zap } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { planStatus, todayISO } from '../../lib/dates'
import { countStudyRecords } from '../../data/backup'
import { getMeta, getSettings } from '../../data/settings'
import { needsBackupReminder } from '../../domain/backupReminder'

const blocks = [
  { name: 'Revisão', min: 20, why: 'Recuperar o que está para ser esquecido fixa a memória.' },
  { name: 'Conteúdo novo', min: 90, why: 'Ler em partes curtas e responder perguntas ao fim de cada uma.' },
  { name: 'Prática', min: 40, why: 'Questões do dia misturadas com assuntos anteriores.' },
  { name: 'Fechamento', min: 30, why: 'Refazer os erros de hoje (ou inglês/SMCP).' },
]

export function TodayPage() {
  const status = planStatus(todayISO())
  const header =
    status.kind === 'before'
      ? `Faltam ${status.daysToStart} dias para o início do plano (04/01/2027).`
      : `Semana ${status.week}, dia ${status.day} do plano.`

  const reminder = useLiveQuery(async () => {
    const [meta, settings, n] = await Promise.all([getMeta(), getSettings(), countStudyRecords()])
    return needsBackupReminder({ now: new Date(), lastExportAt: meta.lastExportAt, reminderDays: settings.backupReminderDays, studyRecordCount: n })
  }, [])

  return (
    <Page title="Hoje" purpose={header}>
      {reminder?.due && (
        <Link to="/ajustes" className="mb-4 flex items-center gap-3 rounded-xl border border-amber/40 bg-amber/10 px-4 py-3 text-sm text-ink">
          <HardDriveDownload size={20} className="shrink-0 text-amber" aria-hidden />
          <span>{reminder.daysSince === null ? 'Você ainda não fez backup.' : `Último backup há ${reminder.daysSince} dias.`} <strong>Fazer backup agora</strong></span>
        </Link>
      )}
      <Card className="mb-4 bg-navy text-paper">
        <p className="text-sm opacity-80">Estudo de hoje · 3 h</p>
        <button type="button" disabled
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-paper px-4 py-4 text-base font-semibold text-navy disabled:opacity-60">
          <Play size={20} aria-hidden /> Iniciar estudo de hoje
        </button>
        <p className="mt-2 text-xs opacity-80">A sessão guiada de 3 h chega na etapa E5. Por enquanto, use Estudar → Revisar agora.</p>
      </Card>

      <Link to="/estudar/sessao?modo=1min"
        className="mb-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-line bg-card px-4 py-3 text-sm font-medium text-navy">
        <Zap size={18} aria-hidden /> Revisão de 1 minuto
      </Link>

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Como o dia é organizado</h2>
      <ol className="space-y-2">
        {blocks.map((b, i) => (
          <li key={b.name}>
            <Card className="flex items-start gap-4 p-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-soft text-sm font-semibold text-navy">{i + 1}</span>
              <div className="flex-1">
                <p className="font-medium">{b.name} <span className="font-normal text-muted">· {b.min} min</span></p>
                <p className="text-sm text-muted">{b.why}</p>
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </Page>
  )
}
