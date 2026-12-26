import type { BlockSize } from '../domain/readingBlocks'

/** Tamanho do bloco de teste escolhido no leitor (por aparelho). */
const SIZE_KEY = 'sp.blockSize'
export const loadBlockSize = (): BlockSize => { try { const v = localStorage.getItem(SIZE_KEY); return v === 'curto' || v === 'longo' ? v : 'medio' } catch { return 'medio' } }
export const saveBlockSize = (v: BlockSize) => { try { localStorage.setItem(SIZE_KEY, v) } catch { /* sem armazenamento */ } }
