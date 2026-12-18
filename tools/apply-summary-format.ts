/**
 * Aplica no repositório PRIVADO o HTML reformatado pelo tools/format_summary_html.py (TD-42).
 * Uso: python3 tools/format_summary_html.py < (JSON {resumo: {seção: html}}) > /tmp/fmt.json
 *      npx tsx tools/apply-summary-format.ts /tmp/fmt.json <pasta do repositório de dados>
 * Só troca o `html` das seções listadas; ids de seção, títulos, texto de busca e leituras do usuário não mudam.
 */
import { readFileSync } from 'node:fs'
import { readTable, writeTable } from './dataRepo'

const [inPath, dataDir] = process.argv.slice(2)
if (!inPath || !dataDir) { console.error('Uso: npx tsx tools/apply-summary-format.ts <fmt.json> <pasta do repositório de dados>'); process.exit(1) }
const fmt = JSON.parse(readFileSync(inPath, 'utf8')) as Record<string, Record<string, string>>
const now = new Date().toISOString()
let n = 0, s = 0
const rows = readTable(dataDir, 'summaries').map((r) => {
  const f = fmt[r.id as string]
  if (!f || r.deletedAt) return r
  const sections = (r.sections as { id: string; html: string }[]).map((x) => (f[x.id] && f[x.id] !== x.html ? (n++, { ...x, html: f[x.id]! }) : x))
  s++
  return { ...r, sections, updatedAt: now }
})
writeTable(dataDir, 'summaries', rows)
console.log(`${n} seções reformatadas em ${s} resumos.`)
