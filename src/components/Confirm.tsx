import { useEffect, useState } from 'react'
import { Button, Sheet, TextField } from './ui'

interface Ask {
  title: string
  body?: string
  confirm: string
  danger?: boolean
  typeToConfirm?: string
  resolve: (ok: boolean) => void
}
let open: (a: Omit<Ask, 'resolve'>) => Promise<boolean> = async () => false

/** Confirmación dentro de la app (sustituye a window.confirm y window.prompt). */
export const ask = (a: Omit<Ask, 'resolve'>) => open(a)

export function ConfirmHost() {
  const [cur, setCur] = useState<Ask | null>(null)
  const [typed, setTyped] = useState('')
  useEffect(() => {
    open = (a) =>
      new Promise((resolve) => {
        setTyped('')
        setCur({ ...a, resolve })
      })
  }, [])
  const close = (ok: boolean) => {
    cur?.resolve(ok)
    setCur(null)
  }
  const blocked = !!cur?.typeToConfirm && typed.trim().toUpperCase() !== cur.typeToConfirm
  return (
    <Sheet
      open={!!cur}
      onClose={() => close(false)}
      title={cur?.title ?? ''}
      footer={
        <div className="flex gap-3">
          <Button variant="ghost" size="lg" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button variant={cur?.danger ? 'danger' : 'primary'} size="lg" className="flex-1" disabled={blocked} onClick={() => close(true)}>
            {cur?.confirm}
          </Button>
        </div>
      }
    >
      {cur?.body && <p className="text-ink-2 whitespace-pre-line">{cur.body}</p>}
      {cur?.typeToConfirm && (
        <TextField className="mt-4" label={`Escribe ${cur.typeToConfirm} para confirmar`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus />
      )}
    </Sheet>
  )
}
