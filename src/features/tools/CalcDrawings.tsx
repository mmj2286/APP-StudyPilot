import type { Drawing, Vals } from '../../domain/calc/calculators'
import { bpJapanese, fmt, nayakDepth, squatBarrass, froudeDepth } from '../../domain/calc/calculators'

/** Desenhos originais (SVG) que acompanham cada calculadora (RF-16): mudam com os valores digitados. */
const C = { ink: 'var(--color-ink)', navy: 'var(--color-navy)', muted: 'var(--color-muted)', line: 'var(--color-line)', ok: 'var(--color-ok)', bad: 'var(--color-bad)', amber: 'var(--color-amber)', water: '#cfe3ef', sea: '#e9f3f9', bottom: '#d8c9a6' }
const T = { fontSize: 11, fill: C.muted, fontFamily: 'inherit' } as const

function Arrow({ x1, y1, x2, y2, color = C.navy, both }: { x1: number; y1: number; x2: number; y2: number; color?: string; both?: boolean }) {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 6
  const head = (x: number, y: number, ang: number) => `M${x},${y} L${x - h * Math.cos(ang - 0.4)},${y - h * Math.sin(ang - 0.4)} M${x},${y} L${x - h * Math.cos(ang + 0.4)},${y - h * Math.sin(ang + 0.4)}`
  return <path d={`M${x1},${y1} L${x2},${y2} ${head(x2, y2, a)} ${both ? head(x1, y1, a + Math.PI) : ''}`} stroke={color} strokeWidth={1.6} fill="none" />
}

export function CalcDrawing({ kind, v }: { kind: Drawing; v: Vals }) {
  const box = (children: React.ReactNode, h = 200, label = 'Desenho do cálculo') => (
    <svg viewBox={`0 0 360 ${h}`} role="img" aria-label={label} className="h-auto w-full rounded-xl border border-line bg-card">{children}</svg>
  )
  if (kind === 'squat' || kind === 'entrada') {
    const draft = kind === 'squat' ? v.draft : v.draft
    const s = kind === 'squat' ? squatBarrass(v.cb, v.v, v.conf === 1) : v.squat
    const depth = kind === 'squat' ? v.depth : nayakDepth({ draft: v.draft, loa: v.loa, sinkPct: v.sinkPct, squat: v.squat, depthChart: v.depthChart, ukcPct: v.ukcPct }).minDepth
    const max = Math.max(depth, draft + s) * 1.1 || 1
    const k = 118 / max, wl = 62
    const keel = wl + draft * k, keelS = keel + s * k, bot = wl + depth * k
    return box(<>
      <rect x="0" y={wl} width="360" height={bot - wl} fill={C.sea} />
      <rect x="0" y={bot} width="360" height={200 - bot} fill={C.bottom} />
      <line x1="0" y1={wl} x2="360" y2={wl} stroke={C.water} strokeWidth={2} />
      {[0, s * k].map((dy, i) => (
        <g key={i} transform={`translate(0 ${dy})`}>
          <path d={`M40,${wl - 16} L290,${wl - 16} L318,${wl - 22} L296,${keel} L62,${keel} Q44,${keel} 40,${keel - 14} Z`} fill={i ? '#ffffffd9' : 'none'} stroke={i ? C.navy : C.muted} strokeWidth={i ? 1.8 : 1} strokeDasharray={i ? undefined : '4 3'} />
          {i === 1 && <rect x={48} y={wl - 34} width={36} height={18} fill="#fff" stroke={C.navy} strokeWidth={1.4} />}
        </g>
      ))}
      <Arrow x1={300} y1={wl} x2={300} y2={keel} both color={C.muted} /><text x={240} y={wl + 14} {...T}>calado {fmt(draft, 1)} m</text>
      {s > 0 && <><Arrow x1={110} y1={keel} x2={110} y2={keelS} both color={C.amber} /><text x={116} y={keelS - 2} {...T} fill={C.amber}>{kind === 'squat' ? 'squat' : 'squat'} {fmt(s)} m</text></>}
      <Arrow x1={190} y1={keelS} x2={190} y2={bot} both color={keelS >= bot ? C.bad : C.ok} />
      <text x={196} y={(keelS + bot) / 2 + 4} {...T} fill={keelS >= bot ? C.bad : C.ok}>UKC {fmt(depth - draft - s)} m</text>
      <text x={8} y={bot + 14} {...T}>fundo · profundidade {fmt(depth, 1)} m</text>
      <text x={8} y={14} {...T}>tracejado = parado · cheio = em movimento (escala real)</text>
    </>)
  }
  if (kind === 'rasas') {
    const fnh = froudeDepth(v.v, v.h)
    const x = (f: number) => 20 + Math.min(f, 1.4) / 1.4 * 320
    const ht = v.h / v.t
    return box(<>
      <text x={20} y={22} {...T}>Froude de profundidade (Fnh)</text>
      <rect x={x(0)} y={30} width={x(0.7) - x(0)} height={22} fill="#d9eee3" />
      <rect x={x(0.7)} y={30} width={x(0.9) - x(0.7)} height={22} fill="#f6e7cd" />
      <rect x={x(0.9)} y={30} width={x(1.1) - x(0.9)} height={22} fill="#f2d3d3" />
      <rect x={x(1.1)} y={30} width={x(1.4) - x(1.1)} height={22} fill="#e6edf3" />
      {[0, 0.7, 0.9, 1.1, 1.4].map((f) => <text key={f} x={x(f) - 6} y={66} {...T}>{fmt(f, 1)}</text>)}
      <path d={`M${x(fnh)},26 L${x(fnh) - 6},18 L${x(fnh) + 6},18 Z`} fill={C.navy} /><line x1={x(fnh)} y1={26} x2={x(fnh)} y2={54} stroke={C.navy} strokeWidth={2} />
      <text x={20} y={96} {...T}>Profundidade / calado (h/T)</text>
      <rect x={20} y={104} width={320} height={22} fill="#d9eee3" />
      <rect x={20} y={104} width={(1.5 - 1) / 2 * 320} height={22} fill="#f6e7cd" />
      <rect x={20} y={104} width={(1.2 - 1) / 2 * 320} height={22} fill="#f2d3d3" />
      {[1, 1.2, 1.5, 2, 3].map((f) => <text key={f} x={20 + Math.min(f - 1, 2) / 2 * 320 - 6} y={140} {...T}>{fmt(f, 1)}</text>)}
      <line x1={20 + Math.min(Math.max(ht - 1, 0), 2) / 2 * 320} y1={100} x2={20 + Math.min(Math.max(ht - 1, 0), 2) / 2 * 320} y2={130} stroke={C.navy} strokeWidth={2} />
      <text x={20} y={170} {...T}>vermelho: h/T ≤ 1,2 (efeitos plenos) · laranja: ≤ 1,5 (significativos)</text>
      <text x={20} y={186} {...T}>Fnh 0,9–1,1: transcrítico, navios de deslocamento não passam</text>
    </>)
  }
  if (kind === 'giro') {
    const L = v.l || 1, td = v.td || L * 4, adv = v.adv || L * 3.5
    const tr = Math.min(v.tr || td / 2, td * 0.95)
    const R = td - tr // no giro estável: x(180°) = afastamento + R = diâmetro tático
    // coordenadas com y para cima; origem = ponto do "execute"
    const cx = tr, cy = adv - R
    const minY = Math.min(0, cy - R), maxY = adv, minX = Math.min(0, cx - R), maxX = td
    const k = Math.min(160 / (maxX - minX), 150 / (maxY - minY))
    const X = (x: number) => 78 + (x - minX) * k, Y = (y: number) => 192 - (y - minY) * k
    const path = `M${X(0)},${Y(0)} C${X(0)},${Y(adv * 0.55)} ${X(tr * 0.35)},${Y(adv)} ${X(tr)},${Y(adv)} A${R * k},${R * k} 0 0 1 ${X(cx + R)},${Y(cy)} A${R * k},${R * k} 0 0 1 ${X(cx)},${Y(cy - R)} A${R * k},${R * k} 0 0 1 ${X(cx - R)},${Y(cy)}`
    return box(<>
      <line x1={X(0)} y1={Y(0) + 6} x2={X(0)} y2={Y(adv) - 10} stroke={C.line} strokeDasharray="3 3" />
      <path d={path} fill="none" stroke={C.navy} strokeWidth={2} />
      <path d={`M${X(0) - 4},${Y(0)} l4,-12 l4,12 z`} fill={C.navy} />
      <Arrow x1={X(0) - 14} y1={Y(0)} x2={X(0) - 14} y2={Y(adv)} both color={C.amber} /><text x={X(0) - 66} y={(Y(0) + Y(adv)) / 2} {...T} fill={C.amber}>avanço</text>
      <Arrow x1={X(0)} y1={Y(adv) - 10} x2={X(tr)} y2={Y(adv) - 10} both color={C.ok} /><text x={X(0) + 4} y={Y(adv) - 16} {...T} fill={C.ok}>afastamento</text>
      <Arrow x1={X(0)} y1={Y(cy)} x2={X(td)} y2={Y(cy)} both color={C.bad} /><text x={X(td / 2) - 30} y={Y(cy) + 14} {...T} fill={C.bad}>diâmetro tático</text>
      <text x={250} y={20} {...T}>avanço {fmt(adv / L, 1)} L (≤ 4,5)</text>
      <text x={250} y={36} {...T}>DT {fmt(td / L, 1)} L (≤ 5)</text>
      <text x={250} y={52} {...T}>afast. {fmt(tr / L, 1)} L</text>
    </>, 210)
  }
  if (kind === 'rebocador') {
    const req = bpJapanese(v.disp)
    const factor = v.mode === 2 ? 0.5 : v.mode === 1 ? 0.64 : 0.8
    const n = Math.min(6, Math.max(1, Math.ceil(req / Math.max(1, v.bp * factor))))
    const pos = v.mode === 0 ? [[48, 100, -1], [334, 100, 1], [48, 70, -1], [334, 130, 1], [48, 130, -1], [334, 70, 1]] : [[110, 150, 0], [250, 150, 0], [180, 150, 0], [140, 150, 0], [220, 150, 0], [80, 150, 0]]
    return box(<>
      <path d="M90,80 L270,80 L300,100 L270,120 L90,120 Z" fill={C.sea} stroke={C.navy} strokeWidth={1.8} />
      <text x={130} y={104} {...T}>Δ {fmt(v.disp, 0)} t</text>
      {pos.slice(0, n).map(([x, y, side], i) => (
        <g key={i}>
          <rect x={x! - 12} y={y! - 7} width={24} height={14} rx={6} fill={C.navy} />
          {v.mode === 0 ? <line x1={x} y1={y} x2={side! < 0 ? 90 : 300} y2={100} stroke={C.muted} /> : <Arrow x1={x!} y1={y! + 10} x2={x!} y2={y! + 30} color={C.amber} />}
        </g>
      ))}
      <text x={10} y={20} {...T}>tração total requerida {fmt(req, 0)} t → {n} rebocador(es) de {fmt(v.bp, 0)} t</text>
      <text x={10} y={190} {...T}>{v.mode === 0 ? 'cabo na proa e na popa: 80% do BP' : v.mode === 1 ? 'no costado: 80% − 20% (wash)' : 'convencional puxando a ré no costado: ≈ 50%'}</text>
    </>)
  }
  if (kind === 'amarra') {
    const f = (13.5 * v.disp * v.v ** 2) / (v.dist || 1) / 1000
    const work = v.rupt / 4
    const ratio = Math.min(f / (work || 1), 2)
    return box(<>
      <rect x="0" y="60" width="360" height="110" fill={C.sea} /><rect x="0" y="170" width="360" height="30" fill={C.bottom} />
      <path d="M190,40 L330,40 L345,60 L330,78 L190,78 Z" fill="#fff" stroke={C.navy} strokeWidth={1.8} />
      <path d="M330,62 Q200,150 50,170" fill="none" stroke={C.muted} strokeWidth={3} strokeDasharray="6 3" />
      <path d="M40,172 l10,-12 l10,12 z" fill={C.navy} />
      <Arrow x1={210} y1={30} x2={270} y2={30} color={C.navy} /><text x={220} y={22} {...T}>{fmt(v.v, 1)} nós</text>
      <rect x={20} y={20} width={120} height={10} fill={C.line} /><rect x={20} y={20} width={60 * ratio} height={10} fill={f <= work ? C.ok : C.bad} />
      <line x1={80} y1={16} x2={80} y2={34} stroke={C.ink} /><text x={20} y={46} {...T}>força {fmt(f, 1)} t · trabalho {fmt(work, 0)} t</text>
      <text x={20} y={192} {...T}>parar em {fmt(v.dist, 0)} m</text>
    </>)
  }
  // estabilidade
  const gm = v.km - v.kg
  const k = 120 / Math.max(v.km, v.kg, 1)
  const yK = 180, yG = yK - v.kg * k, yM = yK - v.km * k
  const phi = Math.min(v.phi, 10) * Math.PI / 180
  return box(<>
    <g transform={`rotate(${(-phi * 180) / Math.PI} 180 150)`}>
      <path d={`M110,${yK - 130} L110,${yK - 20} Q110,${yK} 130,${yK} L230,${yK} Q250,${yK} 250,${yK - 20} L250,${yK - 130}`} fill={C.sea} stroke={C.navy} strokeWidth={1.8} />
      <line x1={180} y1={yK - 150} x2={180} y2={yK + 6} stroke={C.line} strokeDasharray="3 3" />
    </g>
    {[['K', yK], ['G', yG], ['M', yM]].map(([l, y]) => <g key={l as string}><circle cx={180} cy={y as number} r={4} fill={l === 'G' ? C.bad : C.navy} /><text x={188} y={(y as number) + 4} {...T} fill={C.ink}>{l}</text></g>)}
    <Arrow x1={290} y1={yG} x2={290} y2={yM} both color={gm > 0 ? C.ok : C.bad} /><text x={296} y={(yG + yM) / 2 + 4} {...T} fill={gm > 0 ? C.ok : C.bad}>GM {fmt(gm)} m</text>
    <text x={8} y={16} {...T}>Trim {fmt(v.ta - v.tf)} m · banda {fmt(v.phi, 1)}°</text>
  </>)
}
