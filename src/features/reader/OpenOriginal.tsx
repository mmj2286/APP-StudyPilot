import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ExternalLink, Monitor } from 'lucide-react'
import { fileLabel, folderName, folderSupported, openProjectFile, splitFiles } from '../../lib/projectFolder'

/** Botões "Abrir original" (só no computador, com a pasta do projeto conectada). */
export function OpenOriginal({ files }: { files: string[] }) {
  const list = [...new Set(files.flatMap(splitFiles))].filter((f) => /\.pdf$/i.test(f))
  const connected = useLiveQuery(folderName, [])
  const [error, setError] = useState('')
  if (!list.length) return null
  if (!folderSupported()) {
    return <p className="flex items-center gap-2 text-sm text-muted"><Monitor size={16} aria-hidden /> PDF original disponível no computador.</p>
  }
  if (!connected) {
    return (
      <p className="text-sm text-muted">
        Para abrir o PDF original, <Link to="/ajustes" className="font-medium text-navy underline">conecte a pasta do projeto em Ajustes</Link>.
      </p>
    )
  }
  return (
    <div className="space-y-2">
      {list.map((f) => (
        <button key={f} type="button" onClick={() => { setError(''); openProjectFile(f).catch((e: Error) => setError(e.message)) }}
          className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-line bg-card px-3 text-left text-sm font-medium text-navy">
          <ExternalLink size={17} className="shrink-0" aria-hidden /> <span className="min-w-0 flex-1 truncate">Abrir original: {fileLabel(f)}</span>
        </button>
      ))}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  )
}
