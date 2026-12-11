import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Sheet, btnPrimary, btnSecondary, field } from '../../ui/Sheet'
import { listBibItems } from '../../data/library'
import { saveCard, type TCard } from '../../data/cards'
import { parseCloze } from '../../domain/session'
import { TYPE_LABEL } from './CardView'

type Draft = Partial<TCard> & { type: TCard['type'] }

/** Criar/editar cartão. Salvar um rascunho = aprová-lo (validado). */
export function CardEditor({ initial, onClose, onSaved, title }: { initial: Draft; onClose: () => void; onSaved?: (c: TCard) => void; title?: string }) {
  const bib = useLiveQuery(listBibItems, []) ?? []
  const [f, setF] = useState({
    type: initial.type, front: initial.front ?? '', back: initial.back ?? '', itemCode: initial.itemCode ?? '',
    mnemonic: initial.mnemonic ?? '', explanation: initial.explanation ?? '', tags: (initial.tags ?? []).join(', '),
  })
  const [error, setError] = useState('')
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const cloze = useMemo(() => (f.type === 'cloze' ? parseCloze(f.front) : null), [f.type, f.front])

  async function save() {
    setError('')
    if (!f.front.trim()) return setError('Preencha a frente.')
    if (!f.itemCode) return setError('Escolha o item da bibliografia (fonte obrigatória).')
    let back = f.back.trim()
    if (f.type === 'cloze') {
      if (!cloze?.answers.length) return setError('Marque a lacuna com chaves duplas, ex.: validade de {{3 anos}}.')
      back = cloze.answers.join(' · ')
    }
    if (f.type === 'tf' && !/^(v|f)/i.test(back)) return setError('No verso, escreva Verdadeiro ou Falso.')
    if (!back) return setError('Preencha o verso (resposta).')
    const source = initial.source?.itemCode === f.itemCode ? initial.source : { itemCode: f.itemCode, locator: initial.source?.locator ?? 'criado no app' }
    const c = await saveCard({
      ...initial, type: f.type, front: f.front.trim(), back, itemCode: f.itemCode, source,
      mnemonic: f.mnemonic.trim() || undefined, explanation: f.explanation.trim() || undefined,
      tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean), validation: 'validado',
    })
    onSaved?.(c)
    onClose()
  }

  return (
    <Sheet title={title ?? (initial.id ? 'Editar cartão' : 'Novo cartão')} onClose={onClose}>
      <label className="block text-sm font-medium">Tipo
        <select className={field} value={f.type} onChange={set('type')}>
          {(['qa', 'cloze', 'tf', 'number', 'caso', 'desenho'] as const).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
      </label>
      <label className="mt-3 block text-sm font-medium">{f.type === 'cloze' ? 'Texto com a lacuna' : f.type === 'tf' ? 'Afirmação' : 'Frente (pergunta)'}
        <textarea rows={f.type === 'cloze' ? 4 : 3} className={field} value={f.front} onChange={set('front')}
          placeholder={f.type === 'cloze' ? 'Ex.: O certificado de inscrição vale {{3 anos}}.' : f.type === 'number' ? 'Ex.: Validade da autorização de LH?' : ''} />
      </label>
      {f.type === 'cloze' ? (
        <p className="mt-1 text-xs text-muted">{cloze?.answers.length ? <>Lacuna: <b>{cloze.answers.join(' · ')}</b> — frente: “{cloze.front}”</> : 'Coloque a resposta entre {{ e }}.'}</p>
      ) : (
        <label className="mt-3 block text-sm font-medium">{f.type === 'tf' ? 'Resposta (Verdadeiro ou Falso)' : 'Verso (resposta)'}
          <textarea rows={f.type === 'tf' ? 1 : 3} className={field} value={f.back} onChange={set('back')} placeholder={f.type === 'tf' ? 'Verdadeiro' : f.type === 'number' ? 'Ex.: 6 meses' : ''} />
        </label>
      )}
      <label className="mt-3 block text-sm font-medium">Item da bibliografia (fonte)
        <select className={field} value={f.itemCode} onChange={set('itemCode')}>
          <option value="">Escolha…</option>
          {bib.filter((b) => !b.deletedAt).map((b) => <option key={b.id} value={b.itemCode}>{b.itemCode} · {b.title}</option>)}
        </select>
      </label>
      {initial.source?.locator && initial.source.itemCode === f.itemCode && <p className="mt-1 text-xs text-muted">Trecho: {initial.source.locator}</p>}
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-medium text-navy">Dica mnemônica, explicação e etiquetas</summary>
        <label className="mt-2 block text-sm font-medium">Dica mnemônica (aparece quando você erra)<input className={field} value={f.mnemonic} onChange={set('mnemonic')} /></label>
        <label className="mt-3 block text-sm font-medium">Explicação<textarea rows={2} className={field} value={f.explanation} onChange={set('explanation')} /></label>
        <label className="mt-3 block text-sm font-medium">Etiquetas (separe por vírgula)<input className={field} value={f.tags} onChange={set('tags')} /></label>
      </details>
      {error && <p role="alert" className="mt-3 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>}
      <button type="button" onClick={save} className={`${btnPrimary} mt-5`}>{initial.validation === 'rascunho' ? 'Salvar e aprovar' : 'Salvar cartão'}</button>
      <button type="button" onClick={onClose} className={`${btnSecondary} mt-2`}>Cancelar</button>
    </Sheet>
  )
}
