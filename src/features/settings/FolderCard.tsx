import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { FolderOpen, Monitor } from 'lucide-react'
import { Card } from '../../ui/Page'
import { connectFolder, disconnectFolder, folderName, folderSupported } from '../../lib/projectFolder'

/** Ajustes → Pasta do projeto (só no computador): permite abrir os PDFs originais sem enviá-los a lugar nenhum. */
export function FolderCard() {
  const name = useLiveQuery(folderName, [])
  const [error, setError] = useState('')
  if (!folderSupported()) {
    return (
      <Card className="mb-6">
        <p className="flex items-center gap-2 text-sm text-muted"><Monitor size={18} aria-hidden className="shrink-0" /> Os PDFs originais ficam só no computador. Para abri-los pelo app, use o Chrome ou o Edge no PC.</p>
      </Card>
    )
  }
  return (
    <Card className="mb-6">
      {name ? (
        <p className="flex items-center gap-2 text-sm font-medium text-navy"><FolderOpen size={18} aria-hidden /> Conectada: {name}</p>
      ) : (
        <p className="text-sm text-muted">Escolha a pasta <b>PROJETO PRATICAGEM 2027</b>. Os PDFs são lidos direto do seu disco: nada é enviado para a internet nem para o iPhone.</p>
      )}
      <button type="button" onClick={() => { setError(''); connectFolder().catch((e: Error) => e.name !== 'AbortError' && setError(e.message)) }}
        className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 text-[0.95rem] font-semibold text-paper">
        <FolderOpen size={18} aria-hidden /> {name ? 'Trocar pasta' : 'Conectar pasta do projeto'}
      </button>
      {name && <button type="button" onClick={() => disconnectFolder()} className="mt-2 min-h-[44px] w-full text-sm font-medium text-muted">Desconectar</button>}
      <p className="mt-2 text-xs text-muted">Quando o Chrome perguntar, escolha "Permitir sempre" (ou "Permitir em todas as visitas").</p>
      {error && <p role="alert" className="mt-2 text-sm text-bad">{error}</p>}
    </Card>
  )
}
