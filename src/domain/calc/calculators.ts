/**
 * Calculadora de manobra e estabilidade (RF-16, TD-38) — funções puras.
 * Só fórmulas que estão nos resumos da bibliografia (Art. 7): cada calculadora aponta o item de origem.
 * Conversões de unidade (nó → m/s, rad → graus) são matemática, não fórmula de livro, e aparecem como tal.
 */

export type Field = { key: ValKey; label: string; unit: string; def: number; min: number; max: number; step: number; train?: [number, number, number]; options?: { value: number; label: string }[] }
export type Step = { text: string; formula?: string; value?: string }
export type Result = { key: string; label: string; value: number; unit: string; digits: number }
export type Verdict = { ok: boolean; text: string }
export type ValKey = 'adv' | 'am' | 'b' | 'bp' | 'cb' | 'conf' | 'd' | 'depth' | 'depthChart' | 'disp' | 'dist' | 'draft' | 'dwt' | 'fk' | 'gz' | 'h' | 'kg' | 'km' | 'l' | 'loa' | 'mode' | 'phi' | 'rot' | 'rupt' | 'sinkPct' | 'squat' | 't' | 'ta' | 'td' | 'tf' | 'tr' | 'ukcPct' | 'v'
/** valores de entrada (todas as chaves; as não usadas ficam 0) */
export type Vals = Record<ValKey, number>
export type Output = { steps: Step[]; results: Result[]; verdicts: Verdict[]; notes: string[] }
export type Drawing = 'squat' | 'entrada' | 'rasas' | 'giro' | 'rebocador' | 'amarra' | 'estabilidade'
export type CalcDef = {
  id: string; title: string; purpose: string; sources: string[]; drawing: Drawing
  fields: Field[]
  /** resultado pedido no modo treino */
  trainKey: string; tolerance: number
  compute: (v: Vals) => Output
}

export const KNOT_MS = 0.514 // 1 nó = 0,514 m/s (Miguens v. III, elementos meteorológicos)
export const G = 9.81
export const fmt = (x: number, d = 2) => x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })

// ——— fórmulas puras (testadas) ———
/** Barrass: squat máximo em águas abertas = Cb·V²/100 (m; V em nós); em canal confinado, o dobro. */
export const squatBarrass = (cb: number, vKn: number, confinado: boolean) => (cb * vKn ** 2 / 100) * (confinado ? 2 : 1)
/** Nayak: profundidade mínima de entrada. */
export function nayakDepth(i: { draft: number; loa: number; sinkPct: number; squat: number; depthChart: number; ukcPct: number }) {
  const sinkage = (i.sinkPct / 100) * i.loa
  const maxDraft = i.draft + sinkage + i.squat
  const chartErr = i.depthChart <= 20 ? 0.3 : 1.0
  const ukc = (i.ukcPct / 100) * maxDraft
  return { sinkage, maxDraft, chartErr, ukc, minDepth: maxDraft + chartErr + ukc }
}
export const froudeDepth = (vKn: number, h: number) => (vKn * KNOT_MS) / Math.sqrt(G * h)
export const blockage = (am: number, b: number, h: number) => am / (b * h)
/** Fragoso & Cajaty (fórmulas japonesas): tração estática total requerida, t. */
export const bpJapanese = (disp: number) => (disp > 100_000 ? 40 + 0.00001 * disp * 60 : disp / 1000)
/** Nayak: potência total de rebocadores ≈ 0,075·DWT^0,6 (t de tração), p/ vento de 10 m/s. */
export const bpNayak = (dwt: number) => 0.075 * dwt ** 0.6
/** Fonseca: força p/ parar o navio com a amarra, kg (D em t, V em nós, L em m). */
export const chainStopForce = (disp: number, vKn: number, dist: number) => (13.5 * disp * vKn ** 2) / dist
export const chainWeight = (d: number) => 0.0216 * d ** 2

const r = (key: string, label: string, value: number, unit: string, digits = 2): Result => ({ key, label, value, unit, digits })

export const CALCS: CalcDef[] = [
  {
    id: 'squat', title: 'Squat (Barrass)', drawing: 'squat', sources: ['II-2', 'III-6'],
    purpose: 'Quanto o navio afunda em movimento e quanto sobra de folga sob a quilha.',
    fields: [
      { key: 'cb', label: 'Coeficiente de bloco (Cb)', unit: '', def: 0.8, min: 0.4, max: 0.95, step: 0.01, train: [0.6, 0.88, 0.01] },
      { key: 'v', label: 'Velocidade na água', unit: 'nós', def: 8, min: 1, max: 20, step: 0.5, train: [4, 12, 1] },
      { key: 'conf', label: 'Situação', unit: '', def: 0, min: 0, max: 1, step: 1, options: [{ value: 0, label: 'Águas abertas' }, { value: 1, label: 'Canal confinado' }], train: [0, 1, 1] },
      { key: 'draft', label: 'Calado', unit: 'm', def: 12, min: 1, max: 25, step: 0.1, train: [8, 16, 0.5] },
      { key: 'depth', label: 'Profundidade', unit: 'm', def: 14, min: 1, max: 40, step: 0.1, train: [10, 20, 0.5] },
    ],
    trainKey: 'squat', tolerance: 0.05,
    compute: (v) => {
      const conf = v.conf === 1
      const base = squatBarrass(v.cb, v.v, false)
      const s = squatBarrass(v.cb, v.v, conf)
      const ukc = v.depth - v.draft - s
      return {
        steps: [
          { text: 'Squat em águas abertas', formula: 'S = Cb × V² / 100', value: `${fmt(v.cb)} × ${fmt(v.v, 1)}² / 100 = ${fmt(base)} m` },
          ...(conf ? [{ text: 'Em canal confinado o squat dobra', formula: 'S = 2 × Cb × V² / 100', value: `2 × ${fmt(base)} = ${fmt(s)} m` }] : []),
          { text: 'Folga sob a quilha em movimento', formula: 'UKC = profundidade − calado − S', value: `${fmt(v.depth, 1)} − ${fmt(v.draft, 1)} − ${fmt(s)} = ${fmt(ukc)} m` },
        ],
        results: [r('squat', 'Squat', s, 'm'), r('ukc', 'Folga sob a quilha em movimento', ukc, 'm')],
        verdicts: [ukc <= 0 ? { ok: false, text: 'O navio toca o fundo: reduza a velocidade.' } : { ok: true, text: `Sobram ${fmt(ukc)} m sob a quilha.` }],
        notes: ['O squat cresce com o quadrado da velocidade: metade da velocidade, um quarto do squat.', 'Velocidade na água (não no fundo) é a que conta para o squat.'],
      }
    },
  },
  {
    id: 'entrada', title: 'Profundidade mínima de entrada (Nayak)', drawing: 'entrada', sources: ['III-6'],
    purpose: 'Profundidade mínima para entrar no porto somando calado, afundamento, squat, erro da carta e UKC.',
    fields: [
      { key: 'draft', label: 'Calado', unit: 'm', def: 17, min: 2, max: 25, step: 0.1, train: [9, 18, 0.5] },
      { key: 'loa', label: 'Comprimento total (LOA)', unit: 'm', def: 300, min: 30, max: 400, step: 1, train: [150, 330, 10] },
      { key: 'sinkPct', label: 'Afundamento em movimento (% do LOA)', unit: '%', def: 0.2, min: 0.1, max: 0.2, step: 0.05, train: [0.1, 0.2, 0.05] },
      { key: 'squat', label: 'Squat', unit: 'm', def: 0.35, min: 0, max: 3, step: 0.05, train: [0.2, 1, 0.05] },
      { key: 'depthChart', label: 'Profundidade da carta no local', unit: 'm', def: 20, min: 1, max: 100, step: 1, train: [12, 40, 1] },
      { key: 'ukcPct', label: 'UKC (% do calado máximo)', unit: '%', def: 15, min: 10, max: 20, step: 1, train: [10, 20, 5] },
    ],
    trainKey: 'minDepth', tolerance: 0.05,
    compute: (v) => {
      const n = nayakDepth({ draft: v.draft, loa: v.loa, sinkPct: v.sinkPct, squat: v.squat, depthChart: v.depthChart, ukcPct: v.ukcPct })
      return {
        steps: [
          { text: 'Afundamento em movimento (0,1–0,2% do LOA)', formula: 'a = % × LOA', value: `${fmt(v.sinkPct)}% × ${fmt(v.loa, 0)} = ${fmt(n.sinkage)} m` },
          { text: 'Calado máximo', formula: 'calado + a + squat', value: `${fmt(v.draft, 1)} + ${fmt(n.sinkage)} + ${fmt(v.squat)} = ${fmt(n.maxDraft)} m` },
          { text: 'Erro da carta (até 0,3 m em profundidades até 20 m; até 1,0 m entre 20 e 100 m)', value: `${fmt(n.chartErr, 1)} m` },
          { text: 'UKC de 10–20% do calado máximo', formula: 'UKC = % × calado máximo', value: `${fmt(v.ukcPct, 0)}% × ${fmt(n.maxDraft)} = ${fmt(n.ukc)} m` },
          { text: 'Profundidade mínima', formula: 'calado máximo + erro da carta + UKC', value: `${fmt(n.maxDraft)} + ${fmt(n.chartErr, 1)} + ${fmt(n.ukc)} = ${fmt(n.minDepth)} m` },
        ],
        results: [r('maxDraft', 'Calado máximo', n.maxDraft, 'm'), r('minDepth', 'Profundidade mínima', n.minDepth, 'm')],
        verdicts: [], notes: ['Exemplo do livro: LOA 300 m, calado 17 m, squat 0,35 m, UKC 15% → 20,94 m.'],
      }
    },
  },
  {
    id: 'rasas', title: 'Águas rasas e canais', drawing: 'rasas', sources: ['II-2', 'I-3'],
    purpose: 'Quando o fundo começa a mandar: relação profundidade/calado, Froude de profundidade e bloqueio do canal.',
    fields: [
      { key: 'h', label: 'Profundidade (h)', unit: 'm', def: 15, min: 2, max: 60, step: 0.5, train: [10, 25, 0.5] },
      { key: 't', label: 'Calado (T)', unit: 'm', def: 12, min: 1, max: 25, step: 0.1, train: [8, 16, 0.5] },
      { key: 'v', label: 'Velocidade na água', unit: 'nós', def: 10, min: 1, max: 25, step: 0.5, train: [5, 16, 1] },
      { key: 'am', label: 'Área da seção mestra (A_M)', unit: 'm²', def: 500, min: 0, max: 2000, step: 10 },
      { key: 'b', label: 'Largura do canal (b)', unit: 'm', def: 200, min: 0, max: 2000, step: 10 },
    ],
    trainKey: 'fnh', tolerance: 0.03,
    compute: (v) => {
      const ht = v.h / v.t
      const vms = v.v * KNOT_MS
      const fnh = froudeDepth(v.v, v.h)
      const m = v.am > 0 && v.b > 0 ? blockage(v.am, v.b, v.h) : null
      const regime = fnh < 0.7 ? 'subcrítico' : fnh < 0.9 ? 'ondas crescem e alongam (0,7–0,9)' : fnh <= 1.1 ? 'transcrítico (0,9–1,1): resistência, trim e afundamento enormes' : 'supercrítico'
      const steps: Step[] = [
        { text: 'Relação profundidade/calado', formula: 'h / T', value: `${fmt(v.h, 1)} / ${fmt(v.t, 1)} = ${fmt(ht)}` },
        { text: 'Velocidade em m/s (conversão: 1 nó = 0,514 m/s)', value: `${fmt(v.v, 1)} × 0,514 = ${fmt(vms)} m/s` },
        { text: 'Froude de profundidade', formula: 'Fnh = V / √(g·h)', value: `${fmt(vms)} / √(9,81 × ${fmt(v.h, 1)}) = ${fmt(fnh)}` },
      ]
      if (m !== null) steps.push({ text: 'Bloqueio do canal', formula: 'm = A_M / (b·h)', value: `${fmt(v.am, 0)} / (${fmt(v.b, 0)} × ${fmt(v.h, 1)}) = ${fmt(m, 3)}` },
        { text: 'Sobrevelocidade do fluxo de retorno', formula: '≈ 1 / (1 − m)', value: `1 / (1 − ${fmt(m, 3)}) = ${fmt(1 / (1 - m), 3)}` })
      return {
        steps,
        results: [r('ht', 'h/T', ht, '', 2), r('fnh', 'Fnh', fnh, '', 2), ...(m !== null ? [r('m', 'Bloqueio m', m, '', 3)] : [])],
        verdicts: [
          { ok: ht > 1.5, text: ht <= 1.2 ? 'h/T ≤ 1,2: efeitos de águas rasas plenos — raio de giro até dobra.' : ht <= 1.5 ? 'h/T ≤ 1,5: efeitos de águas rasas significativos.' : 'h/T > 1,5: efeitos de águas rasas ainda pequenos.' },
          { ok: fnh < 0.7, text: `Regime: ${regime}.` },
        ],
        notes: ['Com h/T = 1,2 o afundamento é cerca de 4 vezes e o trim 3 vezes o de águas profundas.', 'Em águas rasas a razão de guinada não muda, mas o raio de giro aumenta.'],
      }
    },
  },
  {
    id: 'giro', title: 'Curva de giro e critérios da IMO', drawing: 'giro', sources: ['I-6'],
    purpose: 'Avanço, afastamento e diâmetro tático comparados aos critérios da IMO, e raio do giro pela razão de guinada.',
    fields: [
      { key: 'l', label: 'Comprimento entre perpendiculares (L)', unit: 'm', def: 200, min: 50, max: 400, step: 1, train: [120, 300, 10] },
      { key: 'adv', label: 'Avanço medido', unit: 'm', def: 800, min: 0, max: 3000, step: 10, train: [500, 1300, 10] },
      { key: 'tr', label: 'Afastamento medido', unit: 'm', def: 400, min: 0, max: 2000, step: 10, train: [200, 700, 10] },
      { key: 'td', label: 'Diâmetro tático medido', unit: 'm', def: 900, min: 0, max: 3000, step: 10, train: [500, 1400, 10] },
      { key: 'v', label: 'Velocidade no giro', unit: 'nós', def: 10, min: 1, max: 25, step: 0.5 },
      { key: 'rot', label: 'Razão de guinada', unit: '°/min', def: 30, min: 1, max: 200, step: 1 },
    ],
    trainKey: 'advL', tolerance: 0.03,
    compute: (v) => {
      const advL = v.adv / v.l, tdL = v.td / v.l, trL = v.tr / v.l
      const vms = v.v * KNOT_MS
      const psi = (v.rot * Math.PI) / 180 / 60 // rad/s
      const R = vms / psi
      return {
        steps: [
          { text: 'Avanço em comprimentos do navio', formula: 'avanço / L', value: `${fmt(v.adv, 0)} / ${fmt(v.l, 0)} = ${fmt(advL)} L` },
          { text: 'Diâmetro tático em comprimentos', formula: 'DT / L', value: `${fmt(v.td, 0)} / ${fmt(v.l, 0)} = ${fmt(tdL)} L` },
          { text: 'Afastamento em comprimentos (sem critério na IMO)', formula: 'afastamento / L', value: `${fmt(v.tr, 0)} / ${fmt(v.l, 0)} = ${fmt(trL)} L` },
          { text: 'Razão de guinada em rad/s (conversão)', value: `${fmt(v.rot, 0)} °/min = ${fmt(psi, 4)} rad/s` },
          { text: 'Raio do giro estável', formula: 'R = V / ψ̇', value: `${fmt(vms)} m/s / ${fmt(psi, 4)} rad/s = ${fmt(R, 0)} m` },
        ],
        results: [r('advL', 'Avanço', advL, 'L'), r('tdL', 'Diâmetro tático', tdL, 'L'), r('R', 'Raio do giro', R, 'm', 0)],
        verdicts: [
          { ok: advL <= 4.5, text: `Avanço ${advL <= 4.5 ? 'atende' : 'não atende'} ao critério (≤ 4,5 L).` },
          { ok: tdL <= 5, text: `Diâmetro tático ${tdL <= 5 ? 'atende' : 'não atende'} ao critério (≤ 5 L).` },
        ],
        notes: ['Giro inicial: com 10° de leme, o navio não pode ter navegado mais de 2,5 L até a proa mudar 10°.', 'Provas: curva de giro com 35° de leme, águas profundas, calmo, carregado e sem trim.'],
      }
    },
  },
  {
    id: 'rebocador', title: 'Tração de rebocadores', drawing: 'rebocador', sources: ['II-12', 'III-6'],
    purpose: 'Tração estática total necessária e quanto do bollard pull de cada rebocador é aproveitável.',
    fields: [
      { key: 'disp', label: 'Deslocamento (Δ)', unit: 't', def: 120000, min: 1000, max: 500000, step: 1000, train: [20000, 350000, 5000] },
      { key: 'dwt', label: 'Porte bruto (DWT)', unit: 't', def: 100000, min: 1000, max: 400000, step: 1000 },
      { key: 'bp', label: 'Bollard pull de cada rebocador', unit: 't', def: 50, min: 5, max: 120, step: 1 },
      { key: 'mode', label: 'Uso do rebocador', unit: '', def: 0, min: 0, max: 2, step: 1, options: [{ value: 0, label: 'Na proa/popa com cabo' }, { value: 1, label: 'No costado' }, { value: 2, label: 'Convencional puxando a ré no costado' }] },
    ],
    trainKey: 'bpReq', tolerance: 0.02,
    compute: (v) => {
      const req = bpJapanese(v.disp)
      const nay = bpNayak(v.dwt)
      const factor = v.mode === 2 ? 0.5 : v.mode === 1 ? 0.8 * 0.8 : 0.8
      const eff = v.bp * factor
      const n = Math.ceil(req / eff)
      return {
        steps: [
          v.disp > 100_000
            ? { text: 'Fórmula japonesa (Δ > 100.000 t)', formula: 'BP = 40 + 0,00001 × Δ × 60', value: `40 + 0,00001 × ${fmt(v.disp, 0)} × 60 = ${fmt(req, 1)} t` }
            : { text: 'Fórmula japonesa (Δ < 100.000 t)', formula: 'BP = Δ / 1000', value: `${fmt(v.disp, 0)} / 1000 = ${fmt(req, 1)} t` },
          { text: 'Só 80% do BP de prova é aplicável' + (v.mode === 1 ? '; no costado desconta-se mais 20% (wash)' : v.mode === 2 ? '; convencional puxando a ré no costado ≈ 50% do BP' : ''), value: `${fmt(v.bp, 0)} t × ${fmt(factor, 2)} = ${fmt(eff, 1)} t por rebocador` },
          { text: 'Número de rebocadores', formula: 'BP requerido / BP aproveitável', value: `${fmt(req, 1)} / ${fmt(eff, 1)} → ${n}` },
          { text: 'Comparação (Nayak, sem regra local, vento de 10 m/s)', formula: '≈ 0,075 × DWT^0,6', value: `0,075 × ${fmt(v.dwt, 0)}^0,6 = ${fmt(nay, 1)} t` },
        ],
        results: [r('bpReq', 'Tração total requerida (japonesa)', req, 't', 1), r('eff', 'Aproveitável por rebocador', eff, 't', 1), r('n', 'Rebocadores', n, '', 0), r('nayak', 'Estimativa Nayak', nay, 't', 1)],
        verdicts: [], notes: ['As fórmulas japonesas dependem só de Δ e já embutem fatores de segurança.', 'A decisão final sobre método e número de rebocadores é do Comandante, ouvido o Prático.'],
      }
    },
  },
  {
    id: 'amarra', title: 'Parar o navio com a amarra', drawing: 'amarra', sources: ['II-1'],
    purpose: 'Força na amarra para parar o navio numa distância e se ela cabe na carga de trabalho.',
    fields: [
      { key: 'disp', label: 'Deslocamento (D)', unit: 't', def: 30000, min: 500, max: 300000, step: 500, train: [5000, 80000, 1000] },
      { key: 'v', label: 'Velocidade', unit: 'nós', def: 1, min: 0.1, max: 5, step: 0.1, train: [0.5, 3, 0.5] },
      { key: 'dist', label: 'Distância até parar (L)', unit: 'm', def: 100, min: 5, max: 1000, step: 5, train: [50, 300, 10] },
      { key: 'd', label: 'Bitola da amarra', unit: 'mm', def: 76, min: 10, max: 160, step: 1 },
      { key: 'rupt', label: 'Carga de ruptura da amarra', unit: 't', def: 400, min: 10, max: 2000, step: 10 },
    ],
    trainKey: 'f', tolerance: 0.02,
    compute: (v) => {
      const f = chainStopForce(v.disp, v.v, v.dist)
      const work = v.rupt / 4
      return {
        steps: [
          { text: 'Força para parar o navio', formula: 'F = 13,5 × D × V² / L', value: `13,5 × ${fmt(v.disp, 0)} × ${fmt(v.v, 1)}² / ${fmt(v.dist, 0)} = ${fmt(f, 0)} kg` },
          { text: 'Carga de trabalho = 1/4 da carga de ruptura', value: `${fmt(v.rupt, 0)} / 4 = ${fmt(work, 1)} t` },
          { text: 'Peso por metro da amarra', formula: 'P = 0,0216 × d²', value: `0,0216 × ${fmt(v.d, 0)}² = ${fmt(chainWeight(v.d), 1)} kg/m` },
        ],
        results: [r('f', 'Força na amarra', f, 'kg', 0), r('ft', 'Força na amarra', f / 1000, 't', 1), r('work', 'Carga de trabalho', work, 't', 1)],
        verdicts: [f / 1000 <= work ? { ok: true, text: 'Dentro da carga de trabalho.' } : { ok: false, text: 'Passa da carga de trabalho: o navio até para, mas a amarra pode partir depois, por fadiga.' }],
        notes: ['Dobrar a velocidade quadruplica a força; dobrar a distância de parada a reduz à metade.'],
      }
    },
  },
  {
    id: 'estabilidade', title: 'Estabilidade, trim e banda', drawing: 'estabilidade', sources: ['II-10', 'I-6', 'VII-3'],
    purpose: 'Altura metacêntrica, momento endireitante, trim e afundamento do bojo pela banda.',
    fields: [
      { key: 'km', label: 'KM', unit: 'm', def: 9, min: 1, max: 30, step: 0.05, train: [7, 14, 0.1] },
      { key: 'kg', label: 'KG', unit: 'm', def: 8, min: 0.5, max: 30, step: 0.05, train: [5, 12, 0.1] },
      { key: 'disp', label: 'Deslocamento (Δ)', unit: 't', def: 40000, min: 100, max: 400000, step: 100 },
      { key: 'gz', label: 'GZ no ângulo considerado', unit: 'm', def: 0.3, min: 0, max: 5, step: 0.01 },
      { key: 'ta', label: 'Calado a ré (Ta)', unit: 'm', def: 12.4, min: 0.5, max: 25, step: 0.05 },
      { key: 'tf', label: 'Calado a vante (Tf)', unit: 'm', def: 11.6, min: 0.5, max: 25, step: 0.05 },
      { key: 'b', label: 'Boca (B)', unit: 'm', def: 40, min: 5, max: 70, step: 0.5 },
      { key: 'phi', label: 'Banda (φ)', unit: '°', def: 2, min: 0, max: 10, step: 0.5 },
      { key: 'fk', label: 'Fator FK (0,76–0,90)', unit: '', def: 0.9, min: 0.76, max: 0.9, step: 0.01 },
    ],
    trainKey: 'gm', tolerance: 0.01,
    compute: (v) => {
      const gm = v.km - v.kg
      const mr = v.disp * v.gz
      const trim = v.ta - v.tf
      const tm = (v.ta + v.tf) / 2
      const sk = v.fk * (v.b / 2) * Math.sin((v.phi * Math.PI) / 180)
      return {
        steps: [
          { text: 'Altura metacêntrica (estabilidade inicial)', formula: 'GM = KM − KG', value: `${fmt(v.km)} − ${fmt(v.kg)} = ${fmt(gm)} m` },
          { text: 'Momento endireitante', formula: 'MR = Δ × GZ', value: `${fmt(v.disp, 0)} × ${fmt(v.gz)} = ${fmt(mr, 0)} t·m` },
          { text: 'Trim', formula: 'τ = Ta − Tf', value: `${fmt(v.ta)} − ${fmt(v.tf)} = ${fmt(trim)} m ${trim > 0 ? '(pela popa)' : trim < 0 ? '(pela proa)' : '(sem trim)'}` },
          { text: 'Calado médio', formula: 'Tm = (Ta + Tf) / 2', value: `(${fmt(v.ta)} + ${fmt(v.tf)}) / 2 = ${fmt(tm)} m` },
          { text: 'Afundamento do bojo pela banda', formula: 'SK = FK × (B/2) × sen φ', value: `${fmt(v.fk)} × ${fmt(v.b / 2, 1)} × sen ${fmt(v.phi, 1)}° = ${fmt(sk)} m` },
        ],
        results: [r('gm', 'GM', gm, 'm'), r('mr', 'Momento endireitante', mr, 't·m', 0), r('trim', 'Trim', trim, 'm'), r('tm', 'Calado médio', tm, 'm'), r('sk', 'Afundamento do bojo', sk, 'm')],
        verdicts: [gm > 0 ? { ok: true, text: 'GM positivo: estável na posição inicial.' } : { ok: false, text: 'GM negativo ou nulo: instável — o navio adorna até achar outro equilíbrio.' }],
        notes: ['KG sobe ao consumir combustível ou lastro de tanques baixos ou ao pôr peso no convés.', 'Porta-contêineres e car carriers (GM baixo, muita área vélica) somam o afundamento do bojo à folga do canal.'],
      }
    },
  },
]

/** Valores aleatórios para o modo treino (determinísticos com `rand`). */
export const emptyVals = (): Vals => Object.fromEntries(CALCS.flatMap((c) => c.fields.map((f) => [f.key, 0]))) as Vals
export const defaults = (c: CalcDef): Vals => ({ ...emptyVals(), ...Object.fromEntries(c.fields.map((f) => [f.key, f.def])) })
export function trainValues(c: CalcDef, rand: () => number): Vals {
  const out = defaults(c)
  for (const f of c.fields) {
    if (!f.train) { out[f.key] = f.def; continue }
    const [a, b, s] = f.train
    const steps = Math.round((b - a) / s)
    out[f.key] = +(a + Math.floor(rand() * (steps + 1)) * s).toFixed(4)
  }
  return out
}
/** Resposta do treino aceita dentro da tolerância relativa (mínimo de 0,01 absoluto). */
export function checkAnswer(expected: number, given: number, tol: number) {
  return Math.abs(given - expected) <= Math.max(Math.abs(expected) * tol, 0.01)
}
