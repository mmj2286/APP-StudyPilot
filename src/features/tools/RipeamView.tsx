import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { ASPECT_LABEL, COLOR_HEX, describeSeen, seenLights, SHAPE_LABEL, type Aspect, type Shape, type TRipeam } from '../../domain/ripeam'

/** Desenho próprio (SVG) do que um observador vê: à noite (luzes por setor) ou de dia (marcas). RF-17. */
const W = 360, H = 220

// posição da luz (x −1..1, y 0..6) → tela
const px = (x: number, a: Aspect) => (a === 'BE' || a === 'BB' ? 180 + x * 135 : 180 + x * 48)
const py = (y: number) => 172 - y * 21

function hull(a: Aspect, day: boolean) {
  const fill = day ? '#3a4652' : '#1d2a36', stroke = day ? '#2a333c' : '#33475a'
  const lateral = a === 'BE' || a === 'BB'
  if (lateral) {
    const bowRight = a === 'BE'
    const bx = bowRight ? 315 : 45, sx = bowRight ? 50 : 310
    const m = (lon: number) => px(lon, a)
    return <g>
      <path d={`M${sx},150 L${bx - (bowRight ? 20 : -20)},150 L${bx},140 L${bx - (bowRight ? 26 : -26)},178 L${sx + (bowRight ? 8 : -8)},178 Z`} fill={fill} stroke={stroke} />
      <rect x={Math.min(m(-0.6), m(-0.9))} y={122} width={Math.abs(m(-0.6) - m(-0.9))} height={28} fill={fill} stroke={stroke} />
      <line x1={m(0.45)} y1={150} x2={m(0.45)} y2={py(3) - 4} stroke={stroke} strokeWidth={3} />
      <line x1={m(-0.3)} y1={122} x2={m(-0.3)} y2={py(4.4) - 4} stroke={stroke} strokeWidth={3} />
      <line x1={m(0)} y1={150} x2={m(0)} y2={36} stroke={stroke} strokeWidth={3} />
    </g>
  }
  return <g>
    <path d="M140,150 L220,150 L210,180 L150,180 Z" fill={fill} stroke={stroke} />
    <rect x={150} y={118} width={60} height={32} fill={fill} stroke={stroke} />
    <line x1={180} y1={118} x2={180} y2={30} stroke={stroke} strokeWidth={3} />
    <line x1={132} y1={102} x2={228} y2={102} stroke={stroke} strokeWidth={2} />
  </g>
}


export function NightView({ n, aspect, small }: { n: TRipeam['night']; aspect: Aspect; small?: boolean }) {
  const lights = seenLights(n, aspect)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`À noite, ${ASPECT_LABEL[aspect]}: ${describeSeen(lights)}`} className={`h-auto w-full rounded-xl ${small ? '' : 'border border-line'}`}>
      <defs><radialGradient id="glow"><stop offset="0" stopColor="#fff" stopOpacity="0.9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient></defs>
      <rect width={W} height={H} fill="#0b1620" />
      <rect y={170} width={W} height={50} fill="#0f2231" />
      <g opacity={0.55}>{hull(aspect, false)}</g>
      {lights.map((l, i) => (
        <g key={i} className={l.flash ? 'animate-pulse' : undefined}>
          <circle cx={px(l.x, aspect)} cy={py(l.y)} r={13} fill={COLOR_HEX[l.c]} opacity={0.28} />
          <circle cx={px(l.x, aspect)} cy={py(l.y)} r={5.5} fill={COLOR_HEX[l.c]} />
        </g>
      ))}
      {!small && <text x={10} y={18} fontSize={11} fill="#9fb3c4">Visto {ASPECT_LABEL[aspect]}</text>}
    </svg>
  )
}

function ShapeIcon({ s, x, y, r = 10 }: { s: Shape; x: number; y: number; r?: number }) {
  const k = '#111'
  if (s === 'esfera') return <circle cx={x} cy={y} r={r} fill={k} />
  if (s === 'cone-cima') return <path d={`M${x},${y - r} L${x + r},${y + r} L${x - r},${y + r} Z`} fill={k} />
  if (s === 'cone-baixo') return <path d={`M${x},${y + r} L${x + r},${y - r} L${x - r},${y - r} Z`} fill={k} />
  if (s === 'losango') return <path d={`M${x},${y - r * 1.5} L${x + r},${y} L${x},${y + r * 1.5} L${x - r},${y} Z`} fill={k} />
  if (s === 'ampulheta') return <path d={`M${x - r},${y - r * 1.5} L${x + r},${y - r * 1.5} L${x - r},${y + r * 1.5} L${x + r},${y + r * 1.5} Z`} fill={k} />
  return <rect x={x - r * 0.75} y={y - r * 1.5} width={r * 1.5} height={r * 3} fill={k} />
}
const shapeH = (s: Shape) => (s === 'esfera' || s.startsWith('cone') ? 24 : 34)

function column(list: Shape[], x: number, top: number) {
  let y = top
  return list.map((s, i) => { const h = shapeH(s); const cy = y + h / 2; y += h + 6; return <ShapeIcon key={i} s={s} x={x} y={cy} /> })
}

export function DayView({ day, aspect = 'BE' }: { day: NonNullable<TRipeam['day']>; aspect?: Aspect }) {
  const lateral = aspect === 'BE' || aspect === 'BB'
  const bowX = lateral ? (aspect === 'BE' ? 290 : 70) : 180
  const desc = [day.shapes.length ? `no mastro: ${day.shapes.map((s) => SHAPE_LABEL[s]).join(', ')}` : '', day.bow.length ? `a vante: ${day.bow.map((s) => SHAPE_LABEL[s]).join(', ')}` : '', day.shapesBB.length ? `num bordo: ${day.shapesBB.map((s) => SHAPE_LABEL[s]).join(', ')}` : '', day.shapesBE.length ? `no outro bordo: ${day.shapesBE.map((s) => SHAPE_LABEL[s]).join(', ')}` : '', day.flagA ? 'bandeira A' : ''].filter(Boolean).join('; ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`De dia: ${desc || 'sem marcas'}`} className="h-auto w-full rounded-xl border border-line">
      <rect width={W} height={H} fill="#e9f2f8" /><rect y={170} width={W} height={50} fill="#bcd7e8" />
      {hull(aspect, true)}
      {column(day.shapes, 180, 46)}
      {day.bow.length > 0 && column(day.bow, bowX, 82)}
      {day.shapesBB.length > 0 && column(day.shapesBB, lateral ? (aspect === 'BE' ? 136 : 224) : 224, 100)}
      {day.shapesBE.length > 0 && column(day.shapesBE, lateral ? (aspect === 'BE' ? 224 : 136) : 136, 100)}
      {day.flagA && <g transform="translate(184 46)"><rect width={34} height={24} fill="#fff" stroke="#111" /><rect width={17} height={24} fill="#fff" /><path d="M17,0 L34,0 L26,12 L34,24 L17,24 Z" fill="#1f4fbf" /></g>}
      {day.note && <text x={10} y={18} fontSize={11} fill="#4b5966">{day.note}</text>}
    </svg>
  )
}

/** Toca o padrão do apito: • curto (1 s), — longo (4 s). Só sons • e —. */
export function SoundButton({ pattern }: { pattern: string }) {
  const [playing, setPlaying] = useState(false)
  const ctx = useRef<AudioContext | null>(null)
  useEffect(() => () => { void ctx.current?.close() }, [])
  if (!/^[•—\s]+$/.test(pattern)) return null
  const play = () => {
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      ctx.current ??= new AC()
      const c = ctx.current
      let t = c.currentTime + 0.05
      for (const ch of pattern.replace(/\s/g, '')) {
        const dur = ch === '—' ? 4 : 1
        const o = c.createOscillator(), g = c.createGain()
        o.frequency.value = 220; o.type = 'triangle'
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.05); g.gain.setValueAtTime(0.25, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + dur)
        o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur)
        t += dur + 1
      }
      setPlaying(true)
      setTimeout(() => setPlaying(false), (t - c.currentTime) * 1000)
    } catch { /* sem áudio neste aparelho */ }
  }
  return <button type="button" onClick={play} disabled={playing} aria-label={`Ouvir ${pattern}`} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-line bg-card px-2 text-xs font-semibold text-navy disabled:opacity-50"><Volume2 size={16} aria-hidden /> {playing ? 'tocando…' : 'ouvir'}</button>
}
