import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, Clock, X } from 'lucide-react'
import type { PayStatus } from '../lib/types'
import { fileUrl } from '../data/store'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

/* ---------- Botones ---------- */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export function Button({ variant = 'primary', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'md' | 'lg' }) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background,transform,opacity,box-shadow] active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none select-none',
        size === 'lg' ? 'min-h-14 px-6 text-base' : 'min-h-11 px-4 text-sm',
        variant === 'primary' && 'bg-accent text-on-accent shadow-glow hover:brightness-110',
        variant === 'secondary' && 'bg-surface text-ink border border-control hover:bg-surface-2',
        variant === 'ghost' && 'text-ink hover:bg-surface-2',
        variant === 'danger' && 'bg-bad text-white dark:text-[#0c0d1f] hover:brightness-110',
        className,
      )}
    />
  )
}

export function IconButton({ label, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button {...p} aria-label={label} title={label} className={cx('inline-grid place-items-center size-11 rounded-full text-ink hover:bg-surface-2 active:scale-95 transition', className)} />
}

/* ---------- Tarjeta ---------- */
export function Card({ className, children, as: As = 'section' }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' }) {
  return <As className={cx('bg-surface rounded-lg border border-line/70 shadow-1', className)}>{children}</As>
}

/* ---------- Campos ---------- */
const inputCls = 'w-full min-h-12 rounded-md bg-surface border border-control px-3 text-base text-ink placeholder:text-ink-2/70 focus:outline-none focus-visible:outline-3 focus-visible:outline-accent'

export function TextField({ label, hint, error, className, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string | null }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">
        {label}
      </label>
      <input id={id} {...p} aria-invalid={!!error || undefined} aria-describedby={hint || error ? id + '-d' : undefined} className={cx(inputCls, error && 'border-bad')} />
      {(hint || error) && (
        <p id={id + '-d'} className={cx('mt-1 text-sm', error ? 'text-bad' : 'text-ink-2')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

export function TextArea({ label, className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">
        {label}
      </label>
      <textarea id={id} {...p} className={cx(inputCls, 'py-3 min-h-24')} />
    </div>
  )
}

export function Select({ label, options, className, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: [string, string][] }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">
        {label}
      </label>
      <select id={id} {...p} className={cx(inputCls, 'appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%278%27%3E%3Cpath d=%27M1 1l5 5 5-5%27 stroke=%27%235e5b4f%27 stroke-width=%272%27 fill=%27none%27/%3E%3C/svg%3E")] bg-no-repeat bg-[right_14px_center] pr-10')}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Selector segmentado (botones de opción). Más rápido que un desplegable con una mano. */
export function Segmented<T extends string>({ label, value, options, onChange, hideLabel }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; hideLabel?: boolean }) {
  return (
    <fieldset>
      <legend className={cx('text-sm font-semibold mb-1.5', hideLabel && 'sr-only')}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, l]) => (
          <label key={v} className={cx('min-h-11 px-4 inline-flex items-center rounded-full border cursor-pointer text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent has-[:focus-visible]:outline-offset-2', value === v ? 'bg-ink text-bg border-ink shadow-1' : 'bg-surface border-control text-ink hover:bg-surface-2')}>
            <input type="radio" className="sr-only" checked={value === v} onChange={() => onChange(v)} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * Campo numérico grande con teclado decimal en móvil. Acepta coma o punto.
 * Muestra la unidad, el valor anterior y un aviso si el valor es imposible.
 */
export function NumberField({ label, unit, value, onChange, previous, error, hint, decimals = 1, autoFocus }: { label: string; unit: string; value: number | null | undefined; onChange: (v: number | null) => void; previous?: number | null; error?: string | null; hint?: string; decimals?: number; autoFocus?: boolean }) {
  const id = useId()
  const [text, setText] = useState(value == null ? '' : String(value).replace('.', ','))
  const last = useRef(value)
  useEffect(() => {
    if (value !== last.current) {
      setText(value == null ? '' : String(value).replace('.', ','))
      last.current = value
    }
  }, [value])
  const describe = [previous != null && id + '-p', (error || hint) && id + '-e'].filter(Boolean).join(' ') || undefined
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">
        {label}
      </label>
      <div className={cx('flex items-baseline rounded-md border bg-surface min-h-14 px-3 focus-within:outline-3 focus-within:outline-accent focus-within:outline-offset-2', error ? 'border-bad border-2' : 'border-control')}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          enterKeyHint="next"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-invalid={!!error || undefined}
          aria-describedby={describe}
          className="num font-display w-full bg-transparent py-3 text-2xl font-bold tracking-tight text-ink outline-none focus-visible:outline-none placeholder:text-ink-2/50 placeholder:font-light"
          placeholder={previous != null ? previous.toLocaleString('es-ES') : '0'}
          value={text}
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d.,-]/g, '')
            setText(t)
            const n = t === '' ? null : Number(t.replace(',', '.'))
            const v = n == null || Number.isNaN(n) ? null : n
            last.current = v
            onChange(v)
          }}
        />
        <span className="ml-2 text-sm text-ink-2 font-semibold shrink-0">{unit}</span>
      </div>
      {previous != null && (
        <p id={id + '-p'} className="mt-1 text-sm text-ink-2 num">
          Anterior: {previous.toLocaleString('es-ES', { maximumFractionDigits: decimals })} {unit}
        </p>
      )}
      {(error || hint) && (
        <p id={id + '-e'} role={error ? 'alert' : undefined} className={cx('mt-1 text-sm', error ? 'text-bad font-semibold' : 'text-ink-2')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

/* ---------- Estado de pago (no depende solo del color: icono + texto) ---------- */
export function PaymentBadge({ status, small }: { status: PayStatus | 'sin_plan'; small?: boolean }) {
  const map = {
    pagado: ['Pagado', 'bg-good-bg text-good', CheckCircle2],
    pendiente: ['Pendiente', 'bg-warn-bg text-warn', Clock],
    vencido: ['Vencido', 'bg-bad-bg text-bad', AlertTriangle],
    sin_plan: ['Sin plan', 'bg-surface-2 text-ink-2', Clock],
  } as const
  const [label, cls, Icon] = map[status]
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap', small ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-1', cls)}>
      <Icon aria-hidden className={small ? 'size-3.5' : 'size-4'} />
      {label}
    </span>
  )
}

/* ---------- Estados vacío / error / carga ---------- */
export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="text-center py-10 px-6 max-w-sm mx-auto">
      {icon && <div className="mx-auto mb-4 grid place-items-center size-16 rounded-2xl bg-hero text-white shadow-glow rotate-[-6deg]">{icon}</div>}
      <p className="font-display font-bold text-xl">{title}</p>
      {children && <p className="mt-1 text-ink-2">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-pulse rounded-md bg-surface-2', className)} />
}

/* ---------- Avatar ---------- */
export function Avatar({ name, path, size = 44 }: { name: string; path?: string | null; size?: number }) {
  const url = useFileUrl(path)
  const ini = name
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
  return url ? (
    <img src={url} alt="" width={size} height={size} className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="rounded-full text-white font-display font-bold grid place-items-center shrink-0" style={{ width: size, height: size, fontSize: size * 0.38, background: avatarBg(name) }}>
      {ini}
    </span>
  )
}

const AVATAR_BG = [
  'linear-gradient(135deg,#2d5fff,#7b4dff)',
  'linear-gradient(135deg,#ff5c39,#d6337a)',
  'linear-gradient(135deg,#0b8f6a,#2d5fff)',
  'linear-gradient(135deg,#7b4dff,#d6337a)',
  'linear-gradient(135deg,#c2410c,#ff5c39)',
  'linear-gradient(135deg,#1f2a7a,#2d5fff)',
]
/** Color estable por persona: el mismo nombre siempre da el mismo degradado (todos con texto blanco ≥ 4.5:1). */
function avatarBg(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_BG[h % AVATAR_BG.length]
}

export function useFileUrl(path?: string | null) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    if (!path) {
      setUrl(null)
      return
    }
    fileUrl(path)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setUrl(null))
    return () => {
      alive = false
    }
  }, [path])
  return url
}

/* ---------- Hoja inferior / diálogo ---------- */
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="m-0 mt-auto sm:m-auto w-full max-w-none sm:max-w-lg max-h-[92dvh] rounded-t-xl sm:rounded-xl bg-bg shadow-2 backdrop:backdrop-blur-sm text-ink p-0 backdrop:bg-black/50 open:anim-pop"
    >
      <div className="flex flex-col max-h-[92dvh]">
        <header className="flex items-center justify-between gap-2 px-5 pt-4 pb-2">
          <h2 className="text-xl font-bold">{title}</h2>
          <IconButton label="Cerrar" onClick={onClose}>
            <X />
          </IconButton>
        </header>
        <div className="overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <footer className="px-5 py-3 border-t border-line pb-safe">{footer}</footer>}
      </div>
    </dialog>,
    document.body,
  )
}

/* ---------- Avisos (toasts) ---------- */
type Toast = { id: number; text: string; tone: 'ok' | 'error' }
let pushToast: (t: Omit<Toast, 'id'>) => void = () => {}
export const toast = {
  ok: (text: string) => pushToast({ text, tone: 'ok' }),
  error: (text: string) => pushToast({ text, tone: 'error' }),
}
export function Toaster() {
  const [list, setList] = useState<Toast[]>([])
  useEffect(() => {
    let n = 0
    pushToast = (t) => {
      const id = ++n
      setList((l) => [...l, { ...t, id }])
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), t.tone === 'error' ? 6000 : 2600)
    }
  }, [])
  return (
    <div aria-live="polite" className="fixed z-50 inset-x-0 bottom-28 lg:bottom-6 flex flex-col items-center gap-2 px-4 pointer-events-none">
      {list.map((t) => (
        <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} className={cx('anim-pop pointer-events-auto flex items-center gap-2 rounded-full px-4 py-3 shadow-2 font-semibold max-w-md', t.tone === 'ok' ? 'bg-ink text-bg' : 'bg-bad text-white dark:text-[#0c0d1f]')}>
          {t.tone === 'ok' ? <CheckCircle2 aria-hidden className="size-5 shrink-0" /> : <AlertTriangle aria-hidden className="size-5 shrink-0" />}
          {t.text}
        </div>
      ))}
    </div>
  )
}

/* ---------- Pestañas accesibles ---------- */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto no-scrollbar -mx-4 px-4 py-1">
      {tabs.map(([v, l], i) => (
        <button
          key={v}
          ref={(el) => {
            refs.current[i] = el
          }}
          role="tab"
          id={'tab-' + v}
          aria-selected={value === v}
          aria-controls={'panel-' + v}
          tabIndex={value === v ? 0 : -1}
          onClick={() => onChange(v)}
          onKeyDown={(e) => {
            const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
            if (!d) return
            const j = (i + d + tabs.length) % tabs.length
            onChange(tabs[j][0])
            refs.current[j]?.focus()
          }}
          className={cx('min-h-11 px-4 whitespace-nowrap text-sm font-semibold rounded-full transition-colors', value === v ? 'bg-ink text-bg shadow-1' : 'text-ink-2 hover:text-ink hover:bg-surface-2')}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions, back }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <header className="pt-6 pb-4 flex items-end gap-3">
      {back}
      <div className="flex-1 min-w-0">
        <h1 className="text-3xl font-bold truncate">{title}</h1>
        {subtitle && <div className="text-ink-2 mt-0.5">{subtitle}</div>}
      </div>
      {actions}
    </header>
  )
}

/** Número que cuenta hasta su valor al aparecer (sin animación si se reduce el movimiento). */
export function CountUp({ value, format = (n: number) => String(Math.round(n)), duration = 900 }: { value: number; format?: (n: number) => string; duration?: number }) {
  const [n, setN] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? value : 0))
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setN(value)
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration)
      setN(value * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return (
    <>
      <span aria-hidden>{format(n)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  )
}
