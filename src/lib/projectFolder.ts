import { getDevice, saveDevice } from '../data/device'

/** Acesso, só no computador, à pasta "PROJETO PRATICAGEM 2027" para abrir os PDFs originais (TD-19). */
type PickerWindow = Window & { showDirectoryPicker?: (o?: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle> }
type PermHandle = FileSystemDirectoryHandle & {
  queryPermission?: (o: { mode: 'read' }) => Promise<PermissionState>
  requestPermission?: (o: { mode: 'read' }) => Promise<PermissionState>
}

export function folderSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as PickerWindow).showDirectoryPicker === 'function'
}

export async function connectFolder(): Promise<string> {
  const handle = await (window as PickerWindow).showDirectoryPicker!({ id: 'studypilot-projeto', mode: 'read' })
  await saveDevice({ projectDir: handle })
  return handle.name
}

export async function disconnectFolder() {
  await saveDevice({ projectDir: undefined })
}

export async function folderName(): Promise<string | undefined> {
  return (await getDevice()).projectDir?.name
}

/** "a/b.pdf / Volume 3.pdf" → ["a/b.pdf", "a/Volume 3.pdf"] */
export function splitFiles(field?: string): string[] {
  if (!field) return []
  if (/^0\d_[^;+]+\.pdf$/i.test(field.trim()) && !/\s\/\s/.test(field)) return [field.trim()]
  const parts = field.split(/\s+\/\s+|\s*;\s*/).map((s) => s.trim()).filter(Boolean)
  const out: string[] = []
  for (const p of parts) {
    if (p.includes('/') || !out.length) out.push(p)
    else out.push(out[0]!.slice(0, out[0]!.lastIndexOf('/') + 1) + p)
  }
  return out.filter((p) => /\.(pdf|docx?|xlsx?)$/i.test(p))
}

export const fileLabel = (p: string) => p.split('/').pop() ?? p

async function ensurePermission(h: PermHandle): Promise<boolean> {
  if (!h.queryPermission) return true
  if ((await h.queryPermission({ mode: 'read' })) === 'granted') return true
  return (await h.requestPermission?.({ mode: 'read' })) === 'granted'
}

/**
 * Abre um arquivo da pasta conectada numa aba nova (PDF abre no leitor do Chrome).
 * A aba é aberta já no clique, para o navegador não bloquear.
 */
export async function openProjectFile(relPath: string, page?: number): Promise<void> {
  const tab = window.open('', '_blank')
  try {
    const dir = (await getDevice()).projectDir as PermHandle | undefined
    if (!dir) throw new Error('Conecte a pasta do projeto em Ajustes.')
    if (!(await ensurePermission(dir))) throw new Error('O Chrome não liberou o acesso à pasta.')
    let cur: FileSystemDirectoryHandle = dir
    const parts = relPath.split('/').filter(Boolean)
    // aceita a pasta conectada ser a própria "PROJETO PRATICAGEM 2027" ou a pasta acima dela
    if (parts[0] && parts[0] !== dir.name) {
      try {
        await cur.getDirectoryHandle(parts[0])
      } catch {
        cur = await cur.getDirectoryHandle('PROJETO PRATICAGEM 2027').catch(() => cur)
      }
    }
    for (const seg of parts.slice(0, -1)) cur = await cur.getDirectoryHandle(seg)
    const file = await (await cur.getFileHandle(parts.at(-1)!)).getFile()
    const url = URL.createObjectURL(file)
    if (tab) tab.location.href = url + (page ? `#page=${page}` : '')
    else window.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000)
  } catch (e) {
    tab?.close()
    const err = e as Error
    throw new Error(err.name === 'NotFoundError' ? `Arquivo não encontrado na pasta: ${relPath}` : err.message)
  }
}
