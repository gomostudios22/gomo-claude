import { useState } from 'react'
import { useFileUrl } from './ui'
import { fmtDate } from '../lib/format'

/** Comparador antes/después con deslizador. El control es un input range: funciona con teclado y lector de pantalla. */
export default function PhotoCompare({ before, after, beforeDate, afterDate, blurFace }: { before: string; after: string; beforeDate: string; afterDate: string; blurFace?: boolean }) {
  const a = useFileUrl(before)
  const b = useFileUrl(after)
  const [pos, setPos] = useState(50)
  const face = blurFace ? (
    <div aria-hidden className="absolute left-1/4 right-1/4 top-[3%] h-[20%] rounded-full backdrop-blur-xl bg-white/10" />
  ) : null
  return (
    <div className="relative aspect-[3/4] w-full max-w-md mx-auto rounded-lg overflow-hidden bg-surface-2 select-none touch-pan-y">
      {b && <img src={b} alt={`Después, ${fmtDate(afterDate)}`} className="absolute inset-0 w-full h-full object-cover" draggable={false} />}
      {face}
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        {a && <img src={a} alt={`Antes, ${fmtDate(beforeDate)}`} className="absolute inset-0 w-full h-full object-cover" draggable={false} />}
        {face}
      </div>
      <div aria-hidden className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.25)]" style={{ left: `${pos}%` }}>
        <span className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-11 rounded-full bg-white text-[#1A1A1A] grid place-items-center font-extrabold shadow-2">⇆</span>
      </div>
      <span className="absolute top-2 left-2 rounded-full bg-[#1A1A1A]/80 text-[#F5F3E7] text-xs font-semibold px-2.5 py-1">Antes · {fmtDate(beforeDate)}</span>
      <span className="absolute top-2 right-2 rounded-full bg-[#1A1A1A]/80 text-[#F5F3E7] text-xs font-semibold px-2.5 py-1">Después · {fmtDate(afterDate)}</span>
      <label className="sr-only" htmlFor="slider">Desliza para comparar antes y después</label>
      <input id="slider" type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-valuetext={`${pos} % antes`} className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize" />
    </div>
  )
}
