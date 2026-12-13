import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Dumbbell, Pencil, X } from 'lucide-react'
import { Card, Page } from '../../ui/Page'
import { Sheet, btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { listQuestions, saveQuestion, setQuestionValidation, type TQuestion } from '../../data/exam'
import { listBibItems } from '../../data/library'
import { LETTERS } from '../../domain/exam'
import { QuestionView } from './QuestionView'
import { useNames } from '../../data/names'

type F = 'rascunho' | 'validado' | 'rejeitado'
const TABS: [F, string][] = [['rascunho', 'Rascunhos'], ['validado', 'Aprovadas'], ['rejeitado', 'Rejeitadas']]
const KIND: Record<string, string> = { unica: 'opção única', afirmativas: 'afirmativas I–V', vf: 'V/F em sequência', caso: 'caso prático', ingles: 'inglês' }

/** Banco de questões (RF-06): aprovar, rejeitar ou corrigir as questões inéditas antes de entrarem nos simulados. */
export function QuestionsPage() {
  const names = useNames()
  const [sp] = useSearchParams()
  const data = useLiveQuery(async () => ({ qs: await listQuestions(), titles: new Map((await listBibItems()).map((b) => [b.itemCode, b.title])) }), [])
  const [tab, setTab] = useState<F>('rascunho')
  const [item, setItem] = useState(sp.get('item') ?? '')
  const [edit, setEdit] = useState<TQuestion | null>(null)
  const items = useMemo(() => [...new Set((data?.qs ?? []).map((q) => q.itemCode))].sort((a, b) => a.localeCompare(b, 'pt', { numeric: true })), [data])
  const shown = (data?.qs ?? []).filter((q) => q.validation === tab && (!item || q.itemCode === item)).sort((a, b) => a.itemCode.localeCompare(b.itemCode, 'pt', { numeric: true }) || a.id.localeCompare(b.id))
  const count = (f: F) => (data?.qs ?? []).filter((q) => q.validation === f && (!item || q.itemCode === item)).length
  const approvedIds = (data?.qs ?? []).filter((q) => q.validation === 'validado' && (!item || q.itemCode === item)).map((q) => q.id)

  return (
    <Page wide title="Questões" purpose="Questões inéditas no estilo da banca, já conferidas contra a fonte; rejeite ou corrija qualquer uma que achar errada.">
      <Link to={approvedIds.length ? `/questoes/treino?ids=${approvedIds.slice(0, 40).join(',')}` : '#'} aria-disabled={!approvedIds.length}
        className={`${btnPrimary} mb-3 ${approvedIds.length ? '' : 'pointer-events-none opacity-50'}`}><Dumbbell size={20} aria-hidden /> Treinar aprovadas{item ? ` deste item` : ''} ({Math.min(40, approvedIds.length)})</Link>
      <label className="mb-3 block text-sm font-medium">Item
        <select value={item} onChange={(e) => setItem(e.target.value)} className={`${field} text-base`}>
          <option value="">Todos os itens</option>
          {items.map((c) => <option key={c} value={c}>{names.full(c)}</option>)}
        </select>
      </label>
      <div className="mb-4 grid grid-cols-3 gap-2" role="tablist">
        {TABS.map(([f, l]) => (
          <button key={f} type="button" role="tab" aria-selected={tab === f} onClick={() => setTab(f)}
            className={`min-h-[44px] rounded-xl text-sm font-semibold ${tab === f ? 'bg-navy text-paper' : 'border border-line bg-card'}`}>{l} ({count(f)})</button>
        ))}
      </div>
      <ul className="grid gap-3">
        {shown.map((q) => (
          <li key={q.id}><Card>
            <p className="mb-2 text-xs font-semibold text-muted">{names.full(q.itemCode)} · {KIND[q.kind] ?? q.kind} · {String(q.points).replace('.', ',')} pt</p>
            <QuestionView q={{ ...q, sourceLabel: q.source.locator }} chosen={q.answer} reveal split biblio={names.item(q.itemCode)} />
            <div className="mt-3 grid grid-cols-3 gap-2">
              {q.validation !== 'validado' && <button type="button" onClick={() => setQuestionValidation(q, 'validado')} className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-ok/15 text-sm font-semibold text-ok"><Check size={16} aria-hidden /> Aprovar</button>}
              {q.validation !== 'rejeitado' && <button type="button" onClick={() => setQuestionValidation(q, 'rejeitado')} className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-bad/10 text-sm font-semibold text-bad"><X size={16} aria-hidden /> Rejeitar</button>}
              <button type="button" onClick={() => setEdit(q)} className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-line text-sm font-semibold text-navy"><Pencil size={16} aria-hidden /> Editar</button>
            </div>
          </Card></li>
        ))}
        {!shown.length && <li><Card><p className="text-center text-sm text-muted">{tab === 'rascunho' ? 'Nenhum rascunho para conferir.' : 'Nada aqui.'}</p></Card></li>}
      </ul>
      {edit && <Editor q={edit} title={names.item(edit.itemCode)} onClose={() => setEdit(null)} />}
    </Page>
  )
}

function Editor({ q, title, onClose }: { q: TQuestion; title: string; onClose: () => void }) {
  const [d, setD] = useState<TQuestion>(q)
  const [err, setErr] = useState('')
  return (
    <Sheet title={`Editar questão · ${title}`} onClose={onClose}>
      <label className="block text-sm font-medium">Enunciado<textarea rows={4} value={d.stem} onChange={(e) => setD({ ...d, stem: e.target.value })} className={`${field} text-base`} /></label>
      {(d.statements?.length ?? 0) > 0 && (
        <label className="mt-3 block text-sm font-medium">Afirmativas (uma por linha)
          <textarea rows={6} value={(d.statements ?? []).join('\n')} onChange={(e) => setD({ ...d, statements: e.target.value.split('\n') })} className={`${field} text-base`} /></label>
      )}
      {d.options.map((o, i) => (
        <label key={i} className="mt-3 block text-sm font-medium">({LETTERS[i]})
          <input value={o} onChange={(e) => { const options = [...d.options]; options[i] = e.target.value; setD({ ...d, options }) }} className={`${field} text-base`} /></label>
      ))}
      <label className="mt-3 block text-sm font-medium">Correta
        <select value={d.answer} onChange={(e) => setD({ ...d, answer: Number(e.target.value) })} className={`${field} text-base`}>{LETTERS.map((l, i) => <option key={l} value={i}>({l})</option>)}</select></label>
      <label className="mt-3 block text-sm font-medium">Comentário<textarea rows={4} value={d.explanation} onChange={(e) => setD({ ...d, explanation: e.target.value })} className={`${field} text-base`} /></label>
      {err && <p className="mt-2 text-sm text-bad">{err}</p>}
      <button type="button" className={`${btnPrimary} mt-4`} onClick={async () => {
        try { await saveQuestion({ ...d, statements: d.statements?.map((s) => s.trim()).filter(Boolean) }); onClose() } catch (e) { setErr((e as Error).message) }
      }}>Salvar</button>
      <button type="button" onClick={onClose} className={`${btnSecondary} mt-2`}>Cancelar</button>
    </Sheet>
  )
}
